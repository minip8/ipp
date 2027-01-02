// interview++ test harness for "aligned-on-request". Appended after the candidate's code in judged runs.
// Defines baseAlloc and baseFree over blocks with guard bytes on both sides, at an address whose
// remainder modulo 4096 the test chooses, and reports what the candidate's functions did with them.
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <new>
#include <string>
#include <sys/mman.h>
#include <vector>

namespace ipp_base {
constexpr std::size_t kPage = 4096, kGuard = 64, kLargest = std::size_t{8} << 20;
constexpr unsigned char kGuardByte = 0xA5, kJunk = 0x5A;

struct Block {
    unsigned char* slab;
    unsigned char* start;
    std::size_t size;
};
struct State {
    std::vector<Block> live;
    std::vector<std::string> errors;
    std::size_t offset = 16;
    bool fail = false;
    long allocs = 0, frees = 0;
    void error(const std::string& e) {
        for (const auto& x : errors)
            if (x == e) return;
        errors.push_back(e);
    }
};
inline std::size_t slabSize(std::size_t bytes) { return 2 * kPage + bytes + kGuard; }
inline State& state() {
    static State s;
    return s;
}
// volatile: the optimiser may assume that operator new leaves globals alone.
inline volatile bool watchNew = false;
inline volatile long news = 0;
struct Watch {
    bool before;
    explicit Watch(bool on) : before(watchNew) { watchNew = on; }
    ~Watch() { watchNew = before; }
    Watch(const Watch&) = delete;
    Watch& operator=(const Watch&) = delete;
};
inline bool intact(const Block& b) {
    for (std::size_t i = 0; i < kGuard; ++i)
        if (b.start[b.size + i] != kGuardByte || *(b.start - 1 - i) != kGuardByte) return false;
    return true;
}
}  // namespace ipp_base

void* operator new(std::size_t n) {
    if (ipp_base::watchNew) ipp_base::news = ipp_base::news + 1;
    if (void* p = std::malloc(n ? n : 1)) return p;
    throw std::bad_alloc();
}
void operator delete(void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }

void* baseAlloc(std::size_t bytes) {
    using namespace ipp_base;
    Watch off(false);
    State& s = state();
    ++s.allocs;
    if (s.fail || bytes > kLargest) return nullptr;
    // mmap: addresses above 4 GB, so that arithmetic in 32 bits shows.
    void* slab = mmap(nullptr, slabSize(bytes), PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (slab == MAP_FAILED) return nullptr;
    Block b{static_cast<unsigned char*>(slab), static_cast<unsigned char*>(slab) + kPage + s.offset, bytes};
    std::memset(b.start - kGuard, kGuardByte, bytes + 2 * kGuard);
    std::memset(b.start, kJunk, bytes);
    s.live.push_back(b);
    return b.start;
}

void baseFree(void* p) {
    using namespace ipp_base;
    Watch off(false);
    State& s = state();
    if (!p) return;
    for (std::size_t i = 0; i < s.live.size(); ++i) {
        const Block b = s.live[i];
        if (b.start != p) continue;
        if (!intact(b)) s.error("bytes outside a block of baseAlloc were changed");
        ++s.frees;
        std::memset(b.start, kJunk, b.size);
        munmap(b.slab, slabSize(b.size));
        s.live.erase(s.live.begin() + static_cast<std::ptrdiff_t>(i));
        return;
    }
    s.error("baseFree got an address that is not a block of baseAlloc in use");
}

class AlignedCheck {
    struct Handle {
        unsigned char* p;
        std::size_t size;
        bool usable;
    };
    std::vector<Handle> handles_;

    static unsigned char pattern(std::size_t handle, std::size_t i) {
        return static_cast<unsigned char>(handle * 131 + i * 29 + 7);
    }
    int request(std::size_t size, std::size_t alignment) {
        auto& s = ipp_base::state();
        const long allocs = s.allocs, news = ipp_base::news;
        void* raw;
        {
            ipp_base::Watch on(true);
            raw = ::alignedAlloc(size, alignment);
        }
        if (ipp_base::news != news) s.error("memory came from somewhere else than baseAlloc");
        if (!raw) return -1;
        if (s.allocs - allocs != 1) s.error("alignedAlloc did not call baseAlloc exactly once");
        const auto at = reinterpret_cast<std::uintptr_t>(raw);
        if (at % alignment != 0) s.error("an address is not a multiple of the alignment");
        Handle h{static_cast<unsigned char*>(raw), size, false};
        for (const auto& b : s.live) {
            const auto start = reinterpret_cast<std::uintptr_t>(b.start);
            if (at < start || at > start + b.size || size > start + b.size - at) continue;
            h.usable = true;
            if (b.size > size + alignment + 16) s.error("more than size + alignment + 16 bytes were asked for");
        }
        for (const auto& o : handles_)
            if (o.usable && h.usable && h.p < o.p + o.size && o.p < h.p + size) h.usable = false;
        if (!h.usable) s.error("the bytes of a block are not all inside its own block of baseAlloc");
        const std::size_t number = handles_.size();
        if (h.usable)
            for (std::size_t i = 0; i < size; ++i) h.p[i] = pattern(number, i);
        handles_.push_back(h);
        return static_cast<int>(number);
    }

public:
    AlignedCheck() { ipp_base::state() = {}; }

    void baseOffset(int bytes) { ipp_base::state().offset = static_cast<std::size_t>(bytes); }
    int allocate(int size, int alignment) {
        return request(static_cast<std::size_t>(size), static_cast<std::size_t>(alignment));
    }
    int allocateNearMax(int below, int alignment) {
        return request(SIZE_MAX - static_cast<std::size_t>(below), static_cast<std::size_t>(alignment));
    }
    int allocateFailing(int size, int alignment) {
        ipp_base::state().fail = true;
        const int got = allocate(size, alignment);
        ipp_base::state().fail = false;
        return got;
    }
    void free(int handle) {
        auto& s = ipp_base::state();
        if (handle < 0 || handle >= static_cast<int>(handles_.size())) return;  // an allocation failed before
        Handle& h = handles_[static_cast<std::size_t>(handle)];
        if (h.usable)
            for (std::size_t i = 0; i < h.size; ++i)
                if (h.p[i] != pattern(static_cast<std::size_t>(handle), i)) {
                    s.error("the caller's bytes were changed");
                    break;
                }
        if (!h.usable) return;  // its header may be anywhere
        h.usable = false;
        const long frees = s.frees, news = ipp_base::news;
        {
            ipp_base::Watch on(true);
            ::alignedFree(h.p);
        }
        if (ipp_base::news != news) s.error("memory came from somewhere else than baseAlloc");
        if (s.frees - frees != 1) s.error("alignedFree did not free exactly one block");
    }
    void freeNull() { ::alignedFree(nullptr); }
    int baseBlocks() { return static_cast<int>(ipp_base::state().live.size()); }
    std::vector<std::string> errors() {
        auto& s = ipp_base::state();
        for (const auto& b : s.live)
            if (!ipp_base::intact(b)) s.error("bytes outside a block of baseAlloc were changed");
        return s.errors;
    }
};

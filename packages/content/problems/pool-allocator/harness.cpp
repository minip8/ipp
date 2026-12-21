// interview++ test harness for "pool-allocator". Appended after the candidate's code in judged runs.
//
// The tests drive PoolHarness, which owns at most one ::PoolAllocator at a time. Every block the
// pool hands out is checked (alignment, no overlap with a block still in use, the most recently
// freed block comes back first) and filled with a pattern that is verified when the block is
// freed, so a free list or header that writes into a block in use shows up in errors(). Heap
// allocations made while allocate() or deallocate() run are counted through a replaced global
// operator new (plain and aligned), and the pool's own new/delete calls must balance once it is
// destroyed. (Memory from malloc or aligned_alloc directly is not counted.)

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <new>
#include <optional>
#include <stdexcept>
#include <string>
#include <vector>

namespace ipp_harness_pool {

// volatile: the optimiser may otherwise assume operator new and delete leave globals untouched
// and cache the counts across the candidate's calls.
struct Counter {
    volatile bool on = false;  // true while the candidate's pool code runs
    volatile long news = 0, deletes = 0;
};

inline Counter& counter() {
    static Counter c;
    return c;
}

/// Counts the heap allocations in its scope (the candidate's code).
struct Counted {
    Counted() { counter().on = true; }
    ~Counted() { counter().on = false; }
    Counted(const Counted&) = delete;
    Counted& operator=(const Counted&) = delete;
};

}  // namespace ipp_harness_pool

void* operator new(std::size_t n) {
    if (ipp_harness_pool::counter().on) ++ipp_harness_pool::counter().news;
    if (void* p = std::malloc(n ? n : 1)) return p;
    throw std::bad_alloc();
}
void* operator new[](std::size_t n) { return ::operator new(n); }
void operator delete(void* p) noexcept {
    if (p && ipp_harness_pool::counter().on) ++ipp_harness_pool::counter().deletes;
    std::free(p);
}
void operator delete[](void* p) noexcept { ::operator delete(p); }
void operator delete(void* p, std::size_t) noexcept { ::operator delete(p); }
void operator delete[](void* p, std::size_t) noexcept { ::operator delete(p); }
void* operator new(std::size_t n, std::align_val_t al) {
    if (ipp_harness_pool::counter().on) ++ipp_harness_pool::counter().news;
    const std::size_t a = static_cast<std::size_t>(al) < sizeof(void*) ? sizeof(void*) : static_cast<std::size_t>(al);
    void* p = nullptr;
    if (posix_memalign(&p, a, n ? n : 1) == 0) return p;
    throw std::bad_alloc();
}
void* operator new[](std::size_t n, std::align_val_t al) { return ::operator new(n, al); }
void operator delete(void* p, std::align_val_t) noexcept {
    if (p && ipp_harness_pool::counter().on) ++ipp_harness_pool::counter().deletes;
    std::free(p);
}
void operator delete[](void* p, std::align_val_t al) noexcept { ::operator delete(p, al); }
void operator delete(void* p, std::size_t, std::align_val_t al) noexcept { ::operator delete(p, al); }
void operator delete[](void* p, std::size_t, std::align_val_t al) noexcept { ::operator delete(p, al); }

class PoolHarness {
    struct Block {
        unsigned char* p;
        bool live;
    };
    std::optional<::PoolAllocator> pool;
    std::vector<Block> blocks;          // by handle
    std::vector<unsigned char*> freed;  // freed addresses, most recent last: the expected reuse order
    std::vector<std::string> errs;
    long lifetimeNews = 0, lifetimeDeletes = 0;  // the current pool's new/delete calls

    void error(const std::string& e) {
        for (auto& x : errs)
            if (x == e) return;
        if (errs.size() < 20) errs.push_back(e);
    }
    static unsigned char pattern(int handle, std::size_t i) {
        return static_cast<unsigned char>((handle * 131 + i * 29 + 7) & 0xFF);
    }
    void need() {
        if (!pool) throw std::logic_error("the test has no pool");
    }
    template <class F>
    auto counted(F f) {
        auto& c = ipp_harness_pool::counter();
        long n0 = c.news, d0 = c.deletes;
        struct Tally {
            PoolHarness* h;
            ipp_harness_pool::Counter& c;
            long n0, d0;
            ~Tally() {
                h->lifetimeNews += c.news - n0;
                h->lifetimeDeletes += c.deletes - d0;
            }
        } tally{this, c, n0, d0};
        ipp_harness_pool::Counted scope;
        return f();
    }

public:
    PoolHarness() {
        auto& c = ipp_harness_pool::counter();
        c.on = false;
        c.news = c.deletes = 0;
    }

    // Constructs a new pool (destroying the current one first); returns its blockSize().
    int create(int blockSize, int blockCount) {
        destroy();
        counted([&] {
            pool.emplace(static_cast<std::size_t>(blockSize), static_cast<std::size_t>(blockCount));
            return 0;
        });
        return static_cast<int>(pool->blockSize());
    }

    // allocate(): -1 for nullptr, otherwise a handle (0, 1, 2, ... in order of allocation).
    int allocate() {
        need();
        auto& c = ipp_harness_pool::counter();
        long before = c.news;
        void* raw = counted([&] { return pool->allocate(); });
        const std::size_t size = pool->blockSize();
        if (c.news != before) error("allocate() allocated heap memory");
        if (!raw) return -1;
        auto* p = static_cast<unsigned char*>(raw);
        if (reinterpret_cast<std::uintptr_t>(p) % alignof(std::max_align_t) != 0)
            error("a block is not aligned to alignof(std::max_align_t)");
        for (const Block& b : blocks)
            if (b.live && p < b.p + size && b.p < p + size) {
                error("a block overlaps a block that is still in use");
                break;
            }
        if (!freed.empty()) {
            if (p != freed.back()) error("allocate() did not return the most recently freed block");
            else freed.pop_back();
        }
        const int handle = static_cast<int>(blocks.size());
        for (std::size_t i = 0; i < size; i++) p[i] = pattern(handle, i);
        blocks.push_back({p, true});
        return handle;
    }

    // Checks the block's contents, then deallocate()s it.
    void free(int handle) {
        need();
        Block& b = blocks.at(static_cast<std::size_t>(handle));
        if (!b.live) throw std::logic_error("the test freed a block twice");
        for (std::size_t i = 0, size = pool->blockSize(); i < size; i++)
            if (b.p[i] != pattern(handle, i)) {
                error("a block's contents changed while it was in use");
                break;
            }
        b.live = false;
        auto& c = ipp_harness_pool::counter();
        long before = c.news;
        counted([&] { pool->deallocate(b.p); return 0; });
        if (c.news != before) error("deallocate() allocated heap memory");
        freed.erase(std::remove(freed.begin(), freed.end(), b.p), freed.end());
        freed.push_back(b.p);
    }

    void freeNull() {
        need();
        counted([&] { pool->deallocate(nullptr); return 0; });
    }

    int available() {
        need();
        return static_cast<int>(pool->available());
    }

    // Destroys the pool (if any). Its new and delete calls must balance by then.
    void destroy() {
        if (!pool) return;
        counted([&] { pool.reset(); return 0; });
        if (lifetimeNews != lifetimeDeletes) error("the pool did not release the memory it allocated");
        lifetimeNews = lifetimeDeletes = 0;
        blocks.clear();
        freed.clear();
    }

    std::vector<std::string> errors() { return errs; }
};

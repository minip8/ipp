// interview++ test harness for "one-block-many-rows". Appended after the candidate's code in judged runs.
// Defines baseAlloc with junk in the block and guard bytes around it, and looks at the grid only through
// row pointers that were checked to lie inside the block.
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <new>
#include <string>
#include <vector>

namespace ipp_base {
constexpr std::size_t kGuard = 64, kLargest = std::size_t{8} << 20;
constexpr unsigned char kGuardByte = 0xA5, kJunk = 0x5A;

struct Block {
    unsigned char* slab;
    unsigned char* start;
    std::size_t size;
};
struct State {
    std::vector<Block> live;
    std::vector<std::string> errors;
    bool fail = false;
    long allocs = 0;
    void error(const std::string& e) {
        for (const auto& x : errors)
            if (x == e) return;
        errors.push_back(e);
    }
};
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
    void* slab = nullptr;
    // 16 after a multiple of 64, so that only the promised alignment is there.
    if (posix_memalign(&slab, 64, 2 * kGuard + 16 + bytes) != 0) return nullptr;
    Block b{static_cast<unsigned char*>(slab), static_cast<unsigned char*>(slab) + kGuard + 16, bytes};
    std::memset(b.slab, kGuardByte, 2 * kGuard + 16 + bytes);
    std::memset(b.start, kJunk, bytes);
    s.live.push_back(b);
    return b.start;
}

void baseFree(void* p) {
    using namespace ipp_base;
    State& s = state();
    for (std::size_t i = 0; i < s.live.size(); ++i) {
        const Block b = s.live[i];
        if (b.start != p) continue;
        bool intact = true;
        for (std::size_t k = 0; k < kGuard; ++k)
            intact = intact && b.start[b.size + k] == kGuardByte && *(b.start - 1 - k) == kGuardByte;
        if (!intact) s.error("bytes outside the block were changed");
        std::free(b.slab);
        s.live.erase(s.live.begin() + static_cast<std::ptrdiff_t>(i));
        return;
    }
    s.error("baseFree(grid): grid is not the address of a block of baseAlloc");
}

class GridCheck {
    Cell** grid_ = nullptr;
    std::size_t rows_ = 0, cols_ = 0;
    bool usable_ = false;  // every row lies inside the block

    bool build(std::size_t rows, std::size_t cols) {
        if (grid_) release();
        auto& s = ipp_base::state();
        const long allocs = s.allocs, news = ipp_base::news;
        {
            ipp_base::Watch on(true);
            grid_ = ::makeGrid(rows, cols);
        }
        if (ipp_base::news != news) s.error("memory came from somewhere else than baseAlloc");
        rows_ = rows;
        cols_ = cols;
        usable_ = false;
        if (!grid_) return false;
        if (s.allocs - allocs != 1) s.error("makeGrid did not call baseAlloc exactly once");
        inspect();
        return true;
    }
    void inspect() {
        auto& s = ipp_base::state();
        const ipp_base::Block* block = nullptr;
        for (const auto& b : s.live)
            if (static_cast<void*>(b.start) == static_cast<void*>(grid_)) block = &b;
        if (!block) return s.error("grid is not the address of a block of baseAlloc");
        const std::size_t table = rows_ * sizeof(Cell*), all = rows_ * cols_ * sizeof(Cell);
        if (rows_ > block->size || cols_ > block->size || table + all > block->size)
            return s.error("the block is too small");
        if (block->size > table + 16 + all) s.error("the block is larger than allowed");
        const auto start = reinterpret_cast<std::uintptr_t>(block->start), end = start + block->size;
        bool inside = true, aligned = true, gapless = true;
        for (std::size_t i = 0; i < rows_; ++i) {
            const auto row = reinterpret_cast<std::uintptr_t>(grid_[i]);
            inside = inside && row >= start + table && row <= end && cols_ * sizeof(Cell) <= end - row;
            aligned = aligned && row % alignof(Cell) == 0;
            gapless = gapless && row == reinterpret_cast<std::uintptr_t>(grid_[0]) + i * cols_ * sizeof(Cell);
        }
        if (!inside) return s.error("a row is not inside the block, behind the row pointers");
        if (!gapless) s.error("the rows do not follow each other without gaps");
        if (!aligned) return s.error("a cell is not at a multiple of 16");
        usable_ = gapless;
    }
    bool has(int i, int j) const {
        return usable_ && i >= 0 && j >= 0 && static_cast<std::size_t>(i) < rows_ && static_cast<std::size_t>(j) < cols_;
    }

public:
    GridCheck() { ipp_base::state() = {}; }

    bool make(int rows, int cols) { return build(static_cast<std::size_t>(rows), static_cast<std::size_t>(cols)); }
    bool makeFailing(int rows, int cols) {
        ipp_base::state().fail = true;
        const bool got = make(rows, cols);
        ipp_base::state().fail = false;
        return got;
    }
    bool makeHuge(int rowBits, int moreRows, int colBits, int moreCols) {
        return build((std::size_t{1} << rowBits) + static_cast<std::size_t>(moreRows),
                     (std::size_t{1} << colBits) + static_cast<std::size_t>(moreCols));
    }
    int notZero() {
        if (!usable_) return -1;
        int count = 0;
        for (std::size_t i = 0; i < rows_; ++i)
            for (std::size_t j = 0; j < cols_; ++j) {
                const Cell& c = grid_[i][j];
                if (c.v[0] || c.v[1] || c.v[2] || c.v[3]) ++count;
            }
        return count;
    }
    void set(int i, int j, int value) {
        if (has(i, j)) grid_[i][j].v[0] = value;
    }
    int get(int i, int j) { return has(i, j) ? grid_[i][j].v[0] : -1; }
    int getFlat(int k) {
        return usable_ && k >= 0 && static_cast<std::size_t>(k) < rows_ * cols_ ? (grid_[0] + k)->v[0] : -1;
    }
    int fillAndCount() {
        if (!usable_) return -1;
        int number = 1;
        for (std::size_t i = 0; i < rows_; ++i)
            for (std::size_t j = 0; j < cols_; ++j, ++number)
                for (int& x : grid_[i][j].v) x = number;
        int kept = 0;
        number = 1;
        for (std::size_t i = 0; i < rows_; ++i)
            for (std::size_t j = 0; j < cols_; ++j, ++number) {
                const Cell& c = grid_[i][j];
                if (c.v[0] == number && c.v[1] == number && c.v[2] == number && c.v[3] == number) ++kept;
            }
        return kept;
    }
    int release() {
        if (grid_) ::baseFree(grid_);
        grid_ = nullptr;
        usable_ = false;
        return static_cast<int>(ipp_base::state().live.size());
    }
    std::vector<std::string> errors() { return ipp_base::state().errors; }
};

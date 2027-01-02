#include <cstddef>
#include <cstdint>

struct alignas(16) Cell {
    int v[4];
};

// Given. Keep this declaration.
void* baseAlloc(std::size_t bytes);

// A grid for grid[i][j] in one block, which the caller frees with baseFree(grid); or nullptr.
Cell** makeGrid(std::size_t rows, std::size_t cols) {
    return nullptr;
}

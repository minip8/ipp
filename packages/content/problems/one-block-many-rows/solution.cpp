#include <cstddef>
#include <cstdint>

struct alignas(16) Cell {
    int v[4];
};

// Given. Keep this declaration.
void* baseAlloc(std::size_t bytes);

// A grid for grid[i][j] in one block, which the caller frees with baseFree(grid); or nullptr.
Cell** makeGrid(std::size_t rows, std::size_t cols) {
    if (rows > (SIZE_MAX - alignof(Cell)) / sizeof(Cell*)) return nullptr;
    const std::size_t offset = (rows * sizeof(Cell*) + alignof(Cell) - 1) / alignof(Cell) * alignof(Cell);
    if (cols > (SIZE_MAX - offset) / sizeof(Cell) / rows) return nullptr;

    void* block = baseAlloc(offset + rows * cols * sizeof(Cell));
    if (!block) return nullptr;
    Cell** grid = static_cast<Cell**>(block);
    Cell* cells = reinterpret_cast<Cell*>(static_cast<char*>(block) + offset);
    for (std::size_t i = 0; i < rows; ++i) grid[i] = cells + i * cols;
    for (std::size_t k = 0; k < rows * cols; ++k) cells[k] = Cell{};
    return grid;
}

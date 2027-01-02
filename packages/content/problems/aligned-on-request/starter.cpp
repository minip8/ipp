#include <cstddef>
#include <cstdint>
#include <cstring>

// Given. Keep these two declarations.
void* baseAlloc(std::size_t bytes);
void baseFree(void* p);

// size bytes at a multiple of alignment (a power of two), or nullptr.
void* alignedAlloc(std::size_t size, std::size_t alignment) {
    return nullptr;
}

// Frees what alignedAlloc returned; nullptr does nothing.
void alignedFree(void* p) {
}

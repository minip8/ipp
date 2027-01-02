#include <cstddef>
#include <cstdint>
#include <cstring>

// Given. Keep these two declarations.
void* baseAlloc(std::size_t bytes);
void baseFree(void* p);

// size bytes at a multiple of alignment (a power of two), or nullptr.
void* alignedAlloc(std::size_t size, std::size_t alignment) {
    const std::size_t extra = alignment - 1 + sizeof(void*);
    if (size > SIZE_MAX - extra) return nullptr;
    void* base = baseAlloc(size + extra);
    if (!base) return nullptr;
    // Step over room for the pointer first: base may be aligned already.
    const std::uintptr_t first = reinterpret_cast<std::uintptr_t>(base) + sizeof(void*);
    const std::uintptr_t aligned = (first + alignment - 1) & ~static_cast<std::uintptr_t>(alignment - 1);
    char* result = static_cast<char*>(base) + (aligned - reinterpret_cast<std::uintptr_t>(base));
    std::memcpy(result - sizeof(void*), &base, sizeof(void*));
    return result;
}

// Frees what alignedAlloc returned; nullptr does nothing.
void alignedFree(void* p) {
    if (!p) return;
    void* base;
    std::memcpy(&base, static_cast<char*>(p) - sizeof(void*), sizeof(void*));
    baseFree(base);
}

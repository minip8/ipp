#include <cstddef>
#include <cstdint>

// Copies n bytes from src to dst and returns dst. The ranges do not overlap.
void* copyBytes(void* dst, const void* src, std::size_t n) {
    return nullptr;
}

// The same, but the ranges may overlap.
void* moveBytes(void* dst, const void* src, std::size_t n) {
    return nullptr;
}

#include <cstddef>
#include <cstdint>

// Copies n bytes from src to dst and returns dst. The ranges do not overlap.
void* copyBytes(void* dst, const void* src, std::size_t n) {
    unsigned char* d = static_cast<unsigned char*>(dst);
    const unsigned char* s = static_cast<const unsigned char*>(src);
    for (std::size_t i = 0; i < n; ++i) d[i] = s[i];
    return dst;
}

// The same, but the ranges may overlap.
void* moveBytes(void* dst, const void* src, std::size_t n) {
    unsigned char* d = static_cast<unsigned char*>(dst);
    const unsigned char* s = static_cast<const unsigned char*>(src);
    if (reinterpret_cast<std::uintptr_t>(dst) < reinterpret_cast<std::uintptr_t>(src)) {
        for (std::size_t i = 0; i < n; ++i) d[i] = s[i];
    } else {
        while (n-- > 0) d[n] = s[n];
    }
    return dst;
}

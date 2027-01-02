#include <cstdint>

// The cast gives the mask all 64 bits; with an unsigned a, ~((a) - 1) would clear the upper half of x.
#define ROUND_DOWN(x, a) ((x) & ~((std::uint64_t)(a) - 1))
#define ROUND_UP(x, a) (((x) + ((std::uint64_t)(a) - 1)) & ~((std::uint64_t)(a) - 1))

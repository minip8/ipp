#include <bits/stdc++.h>
using namespace std;

class Register {
    uint32_t x;

public:
    Register(long long value) : x(static_cast<uint32_t>(value)) {}

    long long swapNeighbours() {
        x = (x & 0x55555555u) << 1 | (x & 0xAAAAAAAAu) >> 1;
        return x;
    }

    long long swapPositions(int i, int j) {
        uint32_t differ = (x >> i ^ x >> j) & 1u;
        x ^= differ << i | differ << j;
        return x;
    }

    int parity() {
        uint32_t y = x;
        y ^= y >> 16;
        y ^= y >> 8;
        y ^= y >> 4;
        y ^= y >> 2;
        y ^= y >> 1;
        return y & 1u;
    }
};

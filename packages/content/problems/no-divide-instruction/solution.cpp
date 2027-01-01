#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> divide(int a, int b) {
        if (b == 0) return {-1, a};
        // Unsigned negation is defined for -2^31, unlike abs().
        uint32_t top = a < 0 ? 0u - static_cast<uint32_t>(a) : a;
        uint32_t size = b < 0 ? 0u - static_cast<uint32_t>(b) : b;
        uint32_t quotient = 0, rest = 0;
        for (int bit = 31; bit >= 0; bit--) {
            rest = rest << 1 | (top >> bit & 1);
            if (rest >= size) {
                rest -= size;
                quotient |= 1u << bit;
            }
        }
        if ((a < 0) != (b < 0)) quotient = 0u - quotient;
        if (a < 0) rest = 0u - rest;
        return {static_cast<int>(quotient), static_cast<int>(rest)};
    }
};

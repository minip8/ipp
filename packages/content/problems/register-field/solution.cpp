#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long writeField(long long word, int start, int end, long long value) {
        if (start > end) return word;
        // Shifting ones down keeps the shift below 32, also for a field of all 32 bits.
        uint32_t mask = (~uint32_t{0} >> (31 - (end - start))) << start;
        uint32_t old = static_cast<uint32_t>(word), field = static_cast<uint32_t>(value) << start;
        return (old & ~mask) | (field & mask);
    }
};

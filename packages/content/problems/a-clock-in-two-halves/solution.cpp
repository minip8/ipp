#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    // Returns a value that the 64-bit counter had at some moment during this call.
    uint64_t readTime(const function<uint32_t()>& readHigh, const function<uint32_t()>& readLow) {
        uint32_t high = readHigh();
        while (true) {
            const uint32_t low = readLow();
            const uint32_t again = readHigh();
            if (again == high) return (static_cast<uint64_t>(high) << 32) | low;
            high = again;  // the lower half ran over, so low may belong to either
        }
    }
};

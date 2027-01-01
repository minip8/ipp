#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> multiply(long long a, long long b) {
        uint32_t aHigh = a >> 16, aLow = a & 0xFFFF;
        uint32_t bHigh = b >> 16, bLow = b & 0xFFFF;
        uint32_t ll = aLow * bLow, lh = aLow * bHigh, hl = aHigh * bLow, hh = aHigh * bHigh;
        uint32_t middle = (ll >> 16) + (lh & 0xFFFF) + (hl & 0xFFFF);  // below 2^18
        uint32_t low = middle << 16 | (ll & 0xFFFF);
        uint32_t high = hh + (lh >> 16) + (hl >> 16) + (middle >> 16);
        return {high, low};
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int findMarker(vector<int>& data, long long marker) {
        uint32_t window = 0, wanted = static_cast<uint32_t>(marker);
        int seen = 0;
        for (int byte : data) {
            for (int shift = 7; shift >= 0; shift--) {
                window = window << 1 | (byte >> shift & 1);
                seen++;
                if (seen >= 32 && window == wanted) return seen - 32;
            }
        }
        return -1;
    }
};

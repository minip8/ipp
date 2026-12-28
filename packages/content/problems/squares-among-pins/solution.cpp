#include <bits/stdc++.h>
using namespace std;

class Solution {
    static long long key(long long x, long long y) { return x * 100000007LL + y; }

public:
    int countSquares(vector<vector<int>>& pins) {
        unordered_set<long long> at;
        at.reserve(pins.size() * 4);
        for (auto& p : pins) at.insert(key(p[0], p[1]));
        int found = 0;
        for (auto& a : pins) {
            for (auto& b : pins) {
                int dx = b[0] - a[0], dy = b[1] - a[1];
                if (dx == 0 && dy == 0) continue;
                // The square to the left of the side from a to b.
                if (at.count(key(a[0] - dy, a[1] + dx)) && at.count(key(b[0] - dy, b[1] + dx))) found++;
            }
        }
        return found / 4;  // once per side
    }
};

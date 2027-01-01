#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int highestWater(vector<vector<int>>& stones, int width, int reach, long long energy) {
        sort(stones.begin(), stones.end());
        auto canCross = [&](int level) {
            long long cost = 0;
            int at = 0;
            auto jump = [&](int to) {
                long long d = to - at;
                cost += d * d;
                at = to;
                return d <= reach && cost <= energy;
            };
            for (auto& s : stones)
                if (s[1] >= level && !jump(s[0])) return false;
            return jump(width);
        };
        int low = 1, high = 1'000'000'001;  // at low all stones are dry, at high none
        if (canCross(high)) return -2;
        if (!canCross(low)) return -1;
        while (high - low > 1) {
            int mid = low + (high - low) / 2;
            (canCross(mid) ? low : high) = mid;
        }
        return low;
    }
};

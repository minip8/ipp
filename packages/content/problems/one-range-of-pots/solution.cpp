#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int bestRange(vector<int>& plants, vector<vector<int>>& ranges) {
        sort(plants.begin(), plants.end());
        int best = -1;
        // The sum of the plants is the same for every range, so the sum of the pots decides.
        long long least = LLONG_MAX;
        for (size_t r = 0; r < ranges.size(); r++) {
            auto& pots = ranges[r];
            sort(pots.begin(), pots.end());
            if (pots.back() < plants.back()) continue;
            long long sum = 0;
            auto from = plants.begin();  // the first plant without a pot
            for (int pot : pots) {
                auto to = upper_bound(from, plants.end(), pot);
                sum += (long long)pot * (to - from);
                from = to;
            }
            if (sum < least) {
                least = sum;
                best = (int)r;
            }
        }
        return best;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int longestNest(vector<vector<int>>& frames) {
        vector<pair<int, int>> sides;  // (shorter, -longer): equal widths come with the height descending
        for (auto& f : frames) sides.push_back({min(f[0], f[1]), -max(f[0], f[1])});
        sort(sides.begin(), sides.end());
        vector<int> smallest;  // smallest[k]: least height that ends a nest of k + 1 frames
        for (auto& [width, negated] : sides) {
            int height = -negated;
            auto it = lower_bound(smallest.begin(), smallest.end(), height);
            if (it == smallest.end()) smallest.push_back(height);
            else *it = height;
        }
        return smallest.size();
    }
};

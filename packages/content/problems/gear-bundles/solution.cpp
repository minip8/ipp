#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int cheapestRental(vector<int>& prices, vector<vector<string>>& bundles, vector<string>& needed) {
        unordered_map<string, int> bit;
        for (size_t i = 0; i < needed.size(); i++) bit[needed[i]] = 1 << i;
        vector<int> masks;
        for (auto& items : bundles) {
            int mask = 0;
            for (auto& item : items)
                if (auto it = bit.find(item); it != bit.end()) mask |= it->second;
            masks.push_back(mask);
        }

        int full = (1 << needed.size()) - 1;
        vector<int> best(full + 1, INT_MAX);
        best[0] = 0;
        // Adding a bundle never clears a bit, so increasing order settles each state before its use.
        for (int covered = 0; covered < full; covered++) {
            if (best[covered] == INT_MAX) continue;
            for (size_t i = 0; i < masks.size(); i++) {
                int& next = best[covered | masks[i]];
                next = min(next, best[covered] + prices[i]);
            }
        }
        return best[full] == INT_MAX ? -1 : best[full];
    }
};

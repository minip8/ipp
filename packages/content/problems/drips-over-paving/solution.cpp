#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> levelsAfter(vector<int>& blocks, int drips, int tap) {
        vector<int> levels = blocks;
        int n = levels.size();
        auto restingPlace = [&](int step) {
            int best = tap;
            for (int at = tap + step; at >= 0 && at < n && levels[at] <= levels[at - step]; at += step)
                if (levels[at] < levels[best]) best = at;
            return best;
        };
        while (drips-- > 0) {
            int place = restingPlace(-1);
            if (place == tap) place = restingPlace(1);
            levels[place]++;
        }
        return levels;
    }
};

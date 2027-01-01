#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int bestKilometre(vector<vector<int>>& stations) {
        vector<pair<long long, int>> changes;
        for (auto& s : stations) {
            changes.push_back({(long long)s[0] - s[1], 1});
            changes.push_back({(long long)s[0] + s[1] + 1, -1});
        }
        sort(changes.begin(), changes.end());  // at one place the removals come first, so the count is never too high
        long long best = 0;
        int heard = 0, most = 0;
        for (auto& [place, change] : changes) {
            heard += change;
            if (heard > most) {
                most = heard;
                best = place;
            }
        }
        return best;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> handOut(vector<vector<int>>& likes, vector<int>& points) {
        const int MOD = 1'000'000'007;
        int full = 1 << likes.size();
        vector<vector<int>> fans(points.size());
        for (size_t pupil = 0; pupil < likes.size(); pupil++)
            for (int j : likes[pupil]) fans[j].push_back(1 << pupil);
        // Indexed by the set of pupils who have an instrument; best is -1 if that set is impossible.
        vector<int> ways(full), best(full, -1);
        ways[0] = 1;
        best[0] = 0;
        for (size_t j = 0; j < points.size(); j++)
            for (int have = full - 1; have >= 0; have--)
                for (int bit : fans[j]) {
                    if (!(have & bit) || best[have ^ bit] < 0) continue;
                    ways[have] = (ways[have] + ways[have ^ bit]) % MOD;
                    best[have] = max(best[have], best[have ^ bit] + points[j]);
                }
        return {ways[full - 1], best[full - 1]};
    }
};

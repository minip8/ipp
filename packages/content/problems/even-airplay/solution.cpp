#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int longestStretch(vector<int>& plays) {
        unordered_map<int, int> count;
        for (int song : plays) count[song]++;
        int m = INT_MAX;
        for (auto& [song, times] : count) {
            m = min(m, times);
            times = 0;  // the same map now counts inside the window
        }

        int best = 0, start = 0;
        for (int end = 0; end < (int)plays.size(); end++) {
            int& times = count[plays[end]];
            times++;
            while (times > m) count[plays[start++]]--;
            best = max(best, end - start + 1);
        }
        return best;
    }
};

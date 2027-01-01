#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> purchases(vector<vector<int>>& taps) {
        sort(taps.begin(), taps.end());
        vector<vector<int>> rows;
        for (size_t i = 0; i < taps.size(); i++) {
            bool repeat = i > 0 && equal(taps[i].begin(), taps[i].begin() + 3, taps[i - 1].begin()) &&
                          taps[i][3] - taps[i - 1][3] <= 60;
            if (!repeat) rows.push_back(taps[i]);
        }
        // Rows with equal times keep the order of the first sort: band, stall, cents.
        stable_sort(rows.begin(), rows.end(), [](const auto& a, const auto& b) { return a[3] < b[3]; });
        return rows;
    }
};

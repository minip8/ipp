#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long largestCanvas(vector<vector<int>>& rings) {
        struct Diagonal {
            long long sumX, sumY, length;  // squared length
            int i, j;
            auto key() const { return tie(sumX, sumY, length); }
        };
        vector<Diagonal> all;
        int n = rings.size();
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < i; j++) {
                long long dx = rings[i][0] - rings[j][0], dy = rings[i][1] - rings[j][1];
                all.push_back({rings[i][0] + rings[j][0], rings[i][1] + rings[j][1], dx * dx + dy * dy, i, j});
            }
        }
        sort(all.begin(), all.end(), [](const Diagonal& a, const Diagonal& b) { return a.key() < b.key(); });
        long long best = 0;
        for (size_t start = 0, end = 0; start < all.size(); start = end) {
            while (end < all.size() && all[end].key() == all[start].key()) end++;
            for (size_t p = start; p < end; p++) {
                for (size_t q = start; q < p; q++) {
                    auto &a = rings[all[p].i], &b = rings[all[q].i], &c = rings[all[q].j];
                    long long cross = (long long)(b[0] - a[0]) * (c[1] - a[1]) - (long long)(b[1] - a[1]) * (c[0] - a[0]);
                    best = max(best, llabs(cross));
                }
            }
        }
        return best;
    }
};

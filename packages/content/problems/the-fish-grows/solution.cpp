#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    double largestGrowth(vector<vector<double>>& growth) {
        int n = growth.size();
        // best[mask][last]: largest factor of a chain using exactly `mask` and ending at `last`.
        vector<vector<double>> best(1 << n, vector<double>(n, 0));
        for (int i = 0; i < n; i++) best[1 << i][i] = 1;
        double answer = 0;
        for (int mask = 1; mask < 1 << n; mask++) {
            bool told = mask & (mask - 1);
            for (int last = 0; last < n; last++) {
                if (!(mask >> last & 1)) continue;
                double factor = best[mask][last];
                if (told) answer = max(answer, factor);
                for (int next = 0; next < n; next++) {
                    if (mask >> next & 1) continue;
                    double& slot = best[mask | 1 << next][next];
                    slot = max(slot, factor * growth[last][next]);
                }
            }
        }
        return answer;
    }
};

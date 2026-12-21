#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int largestSquare(vector<vector<int>>& cost, int budget) {
        int m = cost.size(), n = cost[0].size();
        vector<vector<long long>> P(m + 1, vector<long long>(n + 1, 0));
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) P[r + 1][c + 1] = P[r][c + 1] + P[r + 1][c] - P[r][c] + cost[r][c];
        auto fits = [&](int L) {
            for (int r = 0; r + L <= m; r++)
                for (int c = 0; c + L <= n; c++)
                    if (P[r + L][c + L] - P[r][c + L] - P[r + L][c] + P[r][c] <= budget) return true;
            return false;
        };
        int lo = 0, hi = min(m, n);
        while (lo < hi) {
            int mid = (lo + hi + 1) / 2;
            if (fits(mid)) lo = mid;
            else hi = mid - 1;
        }
        return lo;
    }
};

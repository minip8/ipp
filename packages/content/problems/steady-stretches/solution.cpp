#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> steadyStretches(vector<int>& wind, int k) {
        int n = (int)wind.size();
        vector<double> sum(n + 1), squares(n + 1);
        for (int i = 0; i < n; i++) {
            sum[i + 1] = sum[i] + wind[i];
            squares[i + 1] = squares[i] + (double)wind[i] * wind[i];
        }
        auto error = [&](int from, int to) {
            double s = sum[to] - sum[from];
            return squares[to] - squares[from] - s * s / (to - from);
        };
        // best[p][i]: smallest total error of the first i hours in p stretches
        vector<vector<double>> best(k + 1, vector<double>(n + 1, numeric_limits<double>::infinity()));
        vector<vector<int>> start(k + 1, vector<int>(n + 1));
        best[0][0] = 0;
        for (int p = 1; p <= k; p++)
            for (int i = p; i <= n; i++)
                for (int j = p - 1; j < i; j++) {
                    double total = best[p - 1][j] + error(j, i);
                    if (total < best[p][i]) {
                        best[p][i] = total;
                        start[p][i] = j;
                    }
                }
        vector<int> answer(k);
        for (int p = k, end = n; p > 0; p--) answer[p - 1] = end = start[p][end];
        return answer;
    }
};

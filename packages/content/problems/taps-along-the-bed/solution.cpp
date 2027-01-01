#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    double leastEffort(vector<int>& plants, int taps) {
        vector<int> xs = plants;
        sort(xs.begin(), xs.end());
        int n = xs.size();
        vector<long long> total(n + 1), squares(n + 1);
        for (int i = 0; i < n; i++) {
            total[i + 1] = total[i] + xs[i];
            squares[i + 1] = squares[i] + 1LL * xs[i] * xs[i];
        }
        auto cost = [&](int i, int j) {  // one tap, at the mean, for xs[i..j)
            long long m = j - i, s = total[j] - total[i];
            return double(m * (squares[j] - squares[i]) - s * s) / m;
        };
        vector<double> best(n + 1, numeric_limits<double>::infinity());  // first j plants, taps used so far
        best[0] = 0;
        for (int t = 0; t < taps; t++) {
            vector<double> next(n + 1, numeric_limits<double>::infinity());
            next[0] = 0;
            for (int j = 1; j <= n; j++)
                for (int i = 0; i < j; i++) next[j] = min(next[j], best[i] + cost(i, j));
            best = next;
        }
        return best[n];
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    bool worthTheTrip(vector<vector<int>>& rates) {
        int n = rates.size();
        for (int start = 0; start < n; start++) {
            vector<double> best(n, 0.0);  // best[j]: most of good j after exactly k swaps
            best[start] = 1;
            for (int k = 1; k <= n; k++) {
                vector<double> next(n, 0.0);
                for (int i = 0; i < n; i++)
                    for (int j = 0; j < n; j++) next[j] = max(next[j], best[i] * (rates[i][j] / 1e6));
                best = move(next);
                if (best[start] > 1.0001) return true;
            }
        }
        return false;
    }
};

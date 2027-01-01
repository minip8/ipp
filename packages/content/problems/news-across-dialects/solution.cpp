#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int longestRoute(vector<int>& dialect, vector<vector<int>>& friends) {
        int n = dialect.size(), longest = 0;
        vector<vector<int>> next(n);
        for (auto& f : friends) {
            if (abs(dialect[f[0]] - dialect[f[1]]) > 1) continue;
            next[f[0]].push_back(f[1]);
            next[f[1]].push_back(f[0]);
        }
        for (int start = 0; start < n; start++) {
            vector<int> dist(n, -1), order = {start};
            dist[start] = 0;
            for (size_t i = 0; i < order.size(); i++) {
                int a = order[i];
                for (int b : next[a]) {
                    if (dist[b] >= 0) continue;
                    dist[b] = dist[a] + 1;
                    order.push_back(b);
                }
            }
            longest = max(longest, dist[order.back()]);  // the last one reached is the furthest
        }
        return longest;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestStreets(int n, vector<vector<int>>& streets, int a, int b, int hub) {
        vector<vector<int>> near(n);
        for (auto& s : streets) {
            near[s[0]].push_back(s[1]);
            near[s[1]].push_back(s[0]);
        }
        auto distances = [&](int source) {
            vector<int> dist(n, -1);
            queue<int> todo({source});
            dist[source] = 0;
            while (!todo.empty()) {
                int u = todo.front();
                todo.pop();
                for (int v : near[u])
                    if (dist[v] < 0) {
                        dist[v] = dist[u] + 1;
                        todo.push(v);
                    }
            }
            return dist;
        };
        auto fromA = distances(a), fromB = distances(b), fromHub = distances(hub);
        int best = INT_MAX;
        for (int v = 0; v < n; v++)
            if (fromA[v] >= 0 && fromB[v] >= 0 && fromHub[v] >= 0) best = min(best, fromA[v] + fromB[v] + fromHub[v]);
        return best == INT_MAX ? -1 : best;
    }
};

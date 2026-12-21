#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestWalls(vector<vector<int>>& grid) {
        int m = grid.size(), n = grid[0].size();
        vector<int> dist(m * n, INT_MAX);
        deque<int> dq;
        dist[0] = 0;
        dq.push_back(0);
        const int dr[] = {1, -1, 0, 0}, dc[] = {0, 0, 1, -1};
        while (!dq.empty()) {
            int cell = dq.front();
            dq.pop_front();
            int r = cell / n, c = cell % n, d = dist[cell];
            if (cell == m * n - 1) return d;
            for (int k = 0; k < 4; k++) {
                int nr = r + dr[k], nc = c + dc[k];
                if (nr < 0 || nr >= m || nc < 0 || nc >= n) continue;
                int w = grid[nr][nc], next = nr * n + nc;
                if (d + w < dist[next]) {
                    dist[next] = d + w;
                    if (w) dq.push_back(next);
                    else dq.push_front(next);
                }
            }
        }
        return dist[m * n - 1];
    }
};

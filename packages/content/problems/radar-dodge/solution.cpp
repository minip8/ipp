#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> safestRoute(vector<string>& sea) {
        int rows = sea.size(), cols = sea[0].size();
        pair<int, int> start, goal, radar;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                if (sea[r][c] == 'A') start = {r, c};
                if (sea[r][c] == 'B') goal = {r, c};
                if (sea[r][c] == 'R') radar = {r, c};
            }
        auto distance = [&](int r, int c) { return abs(r - radar.first) + abs(c - radar.second); };

        // Fewest steps over cells at least `safety` from the radar, or -1.
        auto steps = [&](int safety) {
            if (distance(start.first, start.second) < safety) return -1;
            vector<vector<int>> dist(rows, vector<int>(cols, -1));
            queue<pair<int, int>> todo({start});
            dist[start.first][start.second] = 0;
            while (!todo.empty()) {
                auto [r, c] = todo.front();
                todo.pop();
                for (auto [y, x] : {pair{r + 1, c}, {r - 1, c}, {r, c + 1}, {r, c - 1}}) {
                    if (y < 0 || y >= rows || x < 0 || x >= cols || sea[y][x] == '#') continue;
                    if (dist[y][x] != -1 || distance(y, x) < safety) continue;
                    dist[y][x] = dist[r][c] + 1;
                    todo.push({y, x});
                }
            }
            return dist[goal.first][goal.second];
        };

        if (steps(0) == -1) return {-1, -1};
        int low = 0, high = rows + cols;  // low is possible, high is not
        while (high - low > 1) {
            int mid = (low + high) / 2;
            (steps(mid) == -1 ? high : low) = mid;
        }
        return {low, steps(low)};
    }
};

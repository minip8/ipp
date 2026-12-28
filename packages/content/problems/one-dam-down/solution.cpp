#include <bits/stdc++.h>
using namespace std;

class Solution {
    static constexpr int FAR = 1e9;

    // Minutes to every cell. Dams are reached but not left.
    vector<vector<int>> spread(const vector<string>& land, const vector<pair<int, int>>& sources) {
        int rows = land.size(), cols = land[0].size();
        vector<vector<int>> dist(rows, vector<int>(cols, FAR));
        queue<pair<int, int>> todo;
        for (auto [r, c] : sources) {
            dist[r][c] = 0;
            todo.push({r, c});
        }
        while (!todo.empty()) {
            auto [r, c] = todo.front();
            todo.pop();
            if (land[r][c] == '#') continue;
            for (auto [y, x] : {pair{r + 1, c}, {r - 1, c}, {r, c + 1}, {r, c - 1}}) {
                if (y < 0 || y >= rows || x < 0 || x >= cols || dist[y][x] != FAR) continue;
                dist[y][x] = dist[r][c] + 1;
                todo.push({y, x});
            }
        }
        return dist;
    }

public:
    vector<int> bestDam(vector<string>& land) {
        int rows = land.size(), cols = land[0].size();
        vector<pair<int, int>> springs, fields;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                if (land[r][c] == 'S') springs.push_back({r, c});
                if (land[r][c] == 'F') fields.push_back({r, c});
            }
        auto water = spread(land, springs);
        vector<vector<vector<int>>> from;
        int now = 0;
        for (auto [r, c] : fields) {
            from.push_back(spread(land, {{r, c}}));
            now = max(now, water[r][c]);
        }
        vector<int> best = {now, -1, -1};
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                if (land[r][c] != '#' || water[r][c] == FAR) continue;
                int last = 0;
                for (size_t f = 0; f < fields.size(); f++) {
                    int direct = water[fields[f].first][fields[f].second];
                    last = max(last, min(direct, water[r][c] + from[f][r][c]));
                }
                if (last < best[0]) best = {last, r, c};
            }
        if (best[0] >= FAR) return {-1, -1, -1};
        return best;
    }
};

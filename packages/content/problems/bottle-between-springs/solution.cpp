#include <bits/stdc++.h>
using namespace std;

class Solution {
    static constexpr int INF = 1e9;

    // Fewest steps from a cell to every other one, without walking on from a spring.
    vector<int> walk(const vector<string>& grid, int from) {
        int rows = grid.size(), cols = grid[0].size();
        vector<int> dist(rows * cols, INF);
        queue<int> todo;
        dist[from] = 0;
        todo.push(from);
        while (!todo.empty()) {
            int cell = todo.front();
            todo.pop();
            int r = cell / cols, c = cell % cols;
            if (cell != from && grid[r][c] == 'o') continue;
            const int moves[4][2] = {{0, 1}, {1, 0}, {0, -1}, {-1, 0}};
            for (auto& [dr, dc] : moves) {
                int y = r + dr, x = c + dc;
                if (y < 0 || x < 0 || y >= rows || x >= cols || grid[y][x] == '#') continue;
                if (dist[y * cols + x] != INF) continue;
                dist[y * cols + x] = dist[cell] + 1;
                todo.push(y * cols + x);
            }
        }
        return dist;
    }

public:
    vector<int> planHike(vector<string>& grid) {
        int cols = grid[0].size();
        vector<int> places;  // A first, B last, springs in between
        int hut = 0;
        for (int i = 0; i < (int)grid.size() * cols; i++) {
            char ch = grid[i / cols][i % cols];
            if (ch == 'A') places.insert(places.begin(), i);
            if (ch == 'o') places.push_back(i);
            if (ch == 'B') hut = i;
        }
        places.push_back(hut);
        int n = places.size();
        vector<vector<int>> leg(n, vector<int>(n, INF));
        for (int u = 0; u + 1 < n; u++) {
            vector<int> dist = walk(grid, places[u]);
            for (int v = 0; v < n; v++)
                if (u != v) leg[u][v] = dist[places[v]];
        }

        vector<int> longest(n, INF);
        longest[0] = 0;
        int legs = 0;
        while (longest[n - 1] == INF) {
            if (++legs == n) return {-1, -1, -1};
            vector<int> next(n, INF);
            for (int u = 0; u < n; u++)
                for (int v = 0; v < n; v++) next[v] = min(next[v], max(longest[u], leg[u][v]));
            longest = next;
        }
        int bottle = longest[n - 1];

        vector<int> steps(n, INF);
        steps[0] = 0;
        for (int i = 0; i < legs; i++) {
            vector<int> next(n, INF);
            for (int u = 0; u < n; u++)
                for (int v = 0; v < n; v++)
                    if (leg[u][v] <= bottle) next[v] = min(next[v], steps[u] + leg[u][v]);
            steps = next;
        }
        return {legs - 1, bottle, steps[n - 1]};
    }
};

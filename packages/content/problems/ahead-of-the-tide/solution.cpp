#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int minutesToGate(vector<string>& flats, vector<vector<int>>& height) {
        int rows = flats.size(), cols = flats[0].size();
        vector<vector<int>> minute(rows, vector<int>(cols, -1));
        queue<pair<int, int>> todo;
        auto enter = [&](int r, int c, int at) {
            if (r < 0 || r == rows || c < 0 || c == cols) return;
            if (flats[r][c] == '#' || minute[r][c] >= 0 || height[r][c] <= at) return;
            minute[r][c] = at;
            todo.push({r, c});
        };
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (flats[r][c] == 'S') enter(r, c, 0);
        while (!todo.empty()) {
            auto [r, c] = todo.front();
            todo.pop();
            if (flats[r][c] == 'G') return minute[r][c];
            int next = minute[r][c] + 1;
            enter(r - 1, c, next);
            enter(r + 1, c, next);
            enter(r, c - 1, next);
            enter(r, c + 1, next);
        }
        return -1;
    }
};

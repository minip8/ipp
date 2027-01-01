#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestSteps(vector<string>& plan) {
        const string turnstiles = "^v<>";
        const int dr[] = {-1, 1, 0, 0}, dc[] = {0, 0, -1, 1};
        int rows = plan.size(), cols = plan[0].size();
        vector<array<bool, 64>> seen(rows * cols);  // cell, keycards held
        queue<array<int, 4>> q;                     // row, column, keycards, steps
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (plan[r][c] == 'S') {
                    q.push({r, c, 0, 0});
                    seen[r * cols + c][0] = true;
                }
        while (!q.empty()) {
            auto [r, c, cards, steps] = q.front();
            q.pop();
            if (plan[r][c] == 'X') return steps;
            size_t out = turnstiles.find(plan[r][c]);
            for (int d = 0; d < 4; d++) {
                if (out != string::npos && (int)out != d) continue;
                int y = r + dr[d], x = c + dc[d];
                if (y < 0 || y >= rows || x < 0 || x >= cols || plan[y][x] == '#') continue;
                char there = plan[y][x];
                size_t in = turnstiles.find(there);
                if (in != string::npos && (int)in != d) continue;
                if (there >= 'A' && there <= 'F' && !(cards >> (there - 'A') & 1)) continue;
                int held = there >= 'a' && there <= 'f' ? cards | 1 << (there - 'a') : cards;
                if (seen[y * cols + x][held]) continue;
                seen[y * cols + x][held] = true;
                q.push({y, x, held, steps + 1});
            }
        }
        return -1;
    }
};

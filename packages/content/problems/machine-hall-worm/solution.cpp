#include <bits/stdc++.h>
using namespace std;

class Solution {
    int simulate(vector<string> hall, int spread, int crash, int repair) {
        int rows = hall.size(), cols = hall[0].size(), crashed = 0;
        vector<vector<int>> age(rows, vector<int>(cols, 0));  // hours infected so far
        for (bool active = true; active;) {
            active = false;
            vector<string> next = hall;
            for (int r = 0; r < rows; r++)
                for (int c = 0; c < cols; c++) {
                    if (hall[r][c] != '.' && hall[r][c] != '*') continue;
                    int near = 0;
                    for (int y = max(0, r - 1); y <= min(rows - 1, r + 1); y++)
                        for (int x = max(0, c - 1); x <= min(cols - 1, c + 1); x++)
                            if ((y != r || x != c) && hall[y][x] == '*') near++;
                    if (hall[r][c] == '.') {
                        if (near >= spread) next[r][c] = '*';
                        continue;
                    }
                    active = true;
                    if (near >= crash) {
                        next[r][c] = 'X';
                        crashed++;
                    } else if (++age[r][c] == repair) {
                        next[r][c] = 'P';
                    }
                }
            hall = move(next);
        }
        return crashed;
    }

public:
    int fewestCrashes(vector<string>& hall, int spread, int crash, int repair) {
        int rows = hall.size(), cols = hall[0].size();
        int best = simulate(hall, spread, crash, repair);
        for (int r = 0; r < rows; r++) {
            vector<string> h = hall;
            h[r].assign(cols, 'P');  // a machine that is off behaves like a patched one
            best = min(best, simulate(h, spread, crash, repair));
        }
        for (int c = 0; c < cols; c++) {
            vector<string> h = hall;
            for (auto& row : h) row[c] = 'P';
            best = min(best, simulate(h, spread, crash, repair));
        }
        return best;
    }
};

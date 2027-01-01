#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int bestDig(vector<vector<int>>& field) {
        int rows = field.size(), cols = field[0].size();
        // down[r + 1][c + 1]: sum from (r, c) up and to the left.
        // up[r + 1][c]: sum from (r, c) up and to the right.
        vector<vector<int>> down(rows + 1, vector<int>(cols + 1)), up = down;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                down[r + 1][c + 1] = down[r][c] + field[r][c];
                up[r + 1][c] = up[r][c + 1] + field[r][c];
            }
        int best = INT_MIN;
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                int total = field[r][c];
                best = max(best, total);
                int most = min({r, c, rows - 1 - r, cols - 1 - c});
                for (int k = 1; k <= most; k++) {
                    total += down[r][c + k] - down[r - k][c];              // top to right
                    total += up[r + k][c + 1] - up[r][c + k + 1];          // right to bottom
                    total += down[r + k + 1][c + 1] - down[r + 1][c - k + 1];  // bottom to left
                    total += up[r + 1][c - k] - up[r - k + 1][c];          // left to top
                    best = max(best, total);
                }
            }
        return best;
    }
};

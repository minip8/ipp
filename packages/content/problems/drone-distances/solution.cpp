#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> findDrones(vector<string>& grid, vector<int>& query) {
        int m = grid.size(), n = grid[0].size();
        vector<vector<array<int, 4>>> d(m, vector<array<int, 4>>(n));  // left, up, down, right
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                d[r][c][0] = c == 0 || grid[r][c - 1] == '#' ? 1 : d[r][c - 1][0] + 1;
                d[r][c][1] = r == 0 || grid[r - 1][c] == '#' ? 1 : d[r - 1][c][1] + 1;
            }
        for (int r = m - 1; r >= 0; r--)
            for (int c = n - 1; c >= 0; c--) {
                d[r][c][2] = r == m - 1 || grid[r + 1][c] == '#' ? 1 : d[r + 1][c][2] + 1;
                d[r][c][3] = c == n - 1 || grid[r][c + 1] == '#' ? 1 : d[r][c + 1][3] + 1;
            }
        vector<vector<int>> found;
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++)
                if (grid[r][c] == 'D' && equal(query.begin(), query.end(), d[r][c].begin())) found.push_back({r, c});
        return found;
    }
};

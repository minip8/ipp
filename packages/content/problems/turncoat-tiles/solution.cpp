#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> countTiles(int n, vector<vector<int>>& moves) {
        vector<vector<int>> wall(n, vector<int>(n, 0));
        vector<int> count(3, 0);
        for (auto& move : moves) {
            int colour = move[0], column = move[1], row = move[2], other = 3 - colour;
            wall[row][column] = colour;
            count[colour]++;
            for (int dr = -1; dr <= 1; dr++) {
                for (int dc = -1; dc <= 1; dc++) {
                    if (dr == 0 && dc == 0) continue;
                    int r = row + dr, c = column + dc, run = 0;
                    while (r >= 0 && r < n && c >= 0 && c < n && wall[r][c] == other) {
                        r += dr, c += dc, run++;
                    }
                    if (r < 0 || r >= n || c < 0 || c >= n || wall[r][c] != colour) continue;
                    for (int i = 1; i <= run; i++) wall[row + i * dr][column + i * dc] = colour;
                    count[colour] += run;
                    count[other] -= run;
                }
            }
        }
        return {count[1], count[2]};
    }
};

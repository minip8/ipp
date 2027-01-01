#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> biggestCross(vector<string>& cloth) {
        int rows = cloth.size(), cols = cloth[0].size();
        // Stitches in a line from each cell, per direction, with a border of zeros around the cloth.
        using Table = vector<vector<int>>;
        Table upLeft(rows + 2, vector<int>(cols + 2)), upRight = upLeft, downLeft = upLeft, downRight = upLeft;
        for (int r = 1; r <= rows; r++)
            for (int c = 1; c <= cols; c++)
                if (cloth[r - 1][c - 1] == '#') {
                    upLeft[r][c] = upLeft[r - 1][c - 1] + 1;
                    upRight[r][c] = upRight[r - 1][c + 1] + 1;
                }
        for (int r = rows; r >= 1; r--)
            for (int c = 1; c <= cols; c++)
                if (cloth[r - 1][c - 1] == '#') {
                    downLeft[r][c] = downLeft[r + 1][c - 1] + 1;
                    downRight[r][c] = downRight[r + 1][c + 1] + 1;
                }
        int best = 0;
        vector<int> centre;
        for (int r = 1; r <= rows; r++)
            for (int c = 1; c <= cols; c++) {
                int size = min({upLeft[r][c], upRight[r][c], downLeft[r][c], downRight[r][c]});
                if (size > best) {
                    best = size;
                    centre = {r - 1, c - 1};
                }
            }
        return centre;
    }
};

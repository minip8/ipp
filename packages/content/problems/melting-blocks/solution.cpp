#include <bits/stdc++.h>
using namespace std;

class MeltingBlocks {
    vector<vector<int>> grid;
    int rows, cols, k;

    // Adds the runs of one line of `length` cells that starts at (r, c) and goes on in steps of (dr, dc).
    void scan(int r, int c, int dr, int dc, int length, vector<vector<int>>& found) {
        int start = 0;
        for (int i = 1; i <= length; i++) {
            int colour = grid[r + start * dr][c + start * dc];
            if (i < length && grid[r + i * dr][c + i * dc] == colour) continue;
            if (colour && i - start >= k)
                found.push_back({r + start * dr, c + start * dc, r + (i - 1) * dr, c + (i - 1) * dc});
            start = i;
        }
    }

public:
    MeltingBlocks(vector<vector<int>>& blocks, int k)
        : grid(blocks), rows(blocks.size()), cols(blocks[0].size()), k(k) {}

    vector<vector<int>> runs() {
        vector<vector<int>> found;
        for (int r = 0; r < rows; r++) scan(r, 0, 0, 1, cols, found);
        for (int c = 0; c < cols; c++) scan(0, c, 1, 0, rows, found);
        return found;
    }

    int melt() {
        vector<vector<char>> gone(rows, vector<char>(cols, 0));
        for (auto& run : runs())
            for (int r = run[0]; r <= run[2]; r++)
                for (int c = run[1]; c <= run[3]; c++) gone[r][c] = 1;
        int melted = 0;
        for (int c = 0; c < cols; c++) {
            int write = rows - 1;
            for (int r = rows - 1; r >= 0; r--) {
                if (gone[r][c]) melted++;
                else grid[write--][c] = grid[r][c];
            }
            while (write >= 0) grid[write--][c] = 0;
        }
        return melted;
    }

    int settle() {
        int rounds = 0;
        while (melt()) rounds++;
        return rounds;
    }

    vector<vector<int>> board() { return grid; }
};

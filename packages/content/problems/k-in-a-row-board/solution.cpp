#include <bits/stdc++.h>
using namespace std;

class LineGame {
    int rows, cols, k;
    int next = 1;  // 0 once the game is over
    unordered_map<long long, int> marks;

    bool inside(int row, int col) const { return row >= 0 && row < rows && col >= 0 && col < cols; }
    long long cell(int row, int col) const { return (long long)row * cols + col; }

    // The player's marks in a row, starting beside (row, col) and going one way.
    int run(int player, int row, int col, int dr, int dc) const {
        int length = 0;
        while (true) {
            row += dr;
            col += dc;
            if (!inside(row, col)) return length;
            auto it = marks.find(cell(row, col));
            if (it == marks.end() || it->second != player) return length;
            length++;
        }
    }

public:
    LineGame(int rows, int cols, int k) : rows(rows), cols(cols), k(k) {}

    string play(int player, int row, int col) {
        if (player != next || !inside(row, col) || marks.count(cell(row, col))) return "illegal";
        marks[cell(row, col)] = player;
        next = 0;
        for (auto [dr, dc] : {pair{0, 1}, {1, 0}, {1, 1}, {1, -1}})
            if (run(player, row, col, dr, dc) + 1 + run(player, row, col, -dr, -dc) >= k) return "win";
        if ((long long)marks.size() == (long long)rows * cols) return "draw";
        next = 3 - player;
        return "ok";
    }
};

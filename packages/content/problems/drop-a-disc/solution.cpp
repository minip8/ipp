#include <bits/stdc++.h>
using namespace std;

class DiscGame {
    int width, height, n;
    int player = 1;  // 0 once the game is over
    long long discs = 0;
    unordered_map<int, vector<char>> columns;  // column -> owners of its discs, from the floor up

    int owner(int column, int row) const {
        auto it = columns.find(column);
        if (row < 0 || it == columns.end() || row >= (int)it->second.size()) return 0;
        return it->second[row];
    }

    // The player's discs in a row, starting beside (column, row) and going one way.
    int run(int column, int row, int dc, int dr) const {
        int length = 0;
        while (owner(column + dc * (length + 1), row + dr * (length + 1)) == player) length++;
        return length;
    }

public:
    DiscGame(int width, int height, int n) : width(width), height(height), n(n) {}

    string drop(int column) {
        if (!player || (width && (column < 0 || column >= width))) return "illegal";
        auto& stack = columns[column];
        int row = stack.size();
        if (height && row == height) return "illegal";
        stack.push_back(player);
        discs++;
        for (auto [dc, dr] : {pair{1, 0}, {0, 1}, {1, 1}, {1, -1}})
            if (run(column, row, dc, dr) + 1 + run(column, row, -dc, -dr) >= n) {
                player = 0;
                return "win";
            }
        if (width && height && discs == (long long)width * height) {
            player = 0;
            return "draw";
        }
        player = 3 - player;
        return "ok";
    }
};

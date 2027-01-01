#include <bits/stdc++.h>
using namespace std;

class FallingShapes {
    using Cells = vector<pair<int, int>>;

    int rows, cols;
    vector<string> settled;
    Cells cells;  // offsets of the falling shape inside its square; empty if none is falling
    int size = 0, row = 0, col = 0;
    bool over = false;

    bool fits(const Cells& shape, int top, int left) const {
        for (auto [r, c] : shape) {
            int y = top + r, x = left + c;
            if (y < 0 || y >= rows || x < 0 || x >= cols || settled[y][x] == '#') return false;
        }
        return true;
    }

    bool place(const Cells& shape, int top, int left) {
        if (shape.empty() || !fits(shape, top, left)) return false;
        cells = shape;
        row = top;
        col = left;
        return true;
    }

    int settle() {
        for (auto [r, c] : cells) settled[row + r][col + c] = '#';
        cells.clear();
        auto full = [](const string& line) { return line.find('.') == string::npos; };
        settled.erase(remove_if(settled.begin(), settled.end(), full), settled.end());
        int removed = rows - (int)settled.size();
        settled.insert(settled.begin(), removed, string(cols, '.'));
        return removed;
    }

public:
    FallingShapes(int rows, int cols) : rows(rows), cols(cols), settled(rows, string(cols, '.')) {}

    bool spawn(vector<string>& shape) {
        if (over || !cells.empty()) return false;
        size = shape.size();
        Cells fresh;
        for (int r = 0; r < size; r++)
            for (int c = 0; c < size; c++)
                if (shape[r][c] == '#') fresh.push_back({r, c});
        over = !place(fresh, 0, (cols - size) / 2);
        return !over;
    }

    bool shift(int dc) { return place(cells, row, col + dc); }

    bool turn() {
        Cells turned;
        for (auto [r, c] : cells) turned.push_back({c, size - 1 - r});
        return place(turned, row, col);
    }

    bool step() {
        if (place(cells, row + 1, col)) return true;
        settle();
        return false;
    }

    int drop() {
        while (place(cells, row + 1, col)) {}
        return settle();
    }

    vector<string> screen() {
        vector<string> out = settled;
        for (auto [r, c] : cells) out[row + r][col + c] = 'o';
        return out;
    }
};

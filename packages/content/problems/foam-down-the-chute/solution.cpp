#include <bits/stdc++.h>
using namespace std;

class Solution {
    static constexpr int WIDTH = 10, FULL = (1 << WIDTH) - 1;

public:
    int finalHeight(string drops) {
        // Rows from the bottom up; bit c of a row is column c.
        const map<char, vector<int>> shapes = {
            {'B', {3, 3}}, {'R', {15}},   {'P', {1, 1, 1, 1}}, {'T', {2, 7}},
            {'S', {3, 6}}, {'Z', {6, 3}}, {'L', {3, 1, 1}},    {'J', {3, 2, 2}},
        };
        vector<int> foam;            // row number -> foam in the row; a row keeps its number when it moves down
        vector<int> left;            // numbers of the rows not cut out, from the bottom up: always ascending
        vector<int> columns[WIDTH];  // numbers of the rows with foam in this column, ascending
        istringstream in(drops);
        for (string drop; in >> drop;) {
            vector<int> piece = shapes.at(drop[0]);
            for (int& row : piece) row <<= drop[1] - '0';
            int size = piece.size(), bottom = 0;
            for (int c = 0; c < WIDTH; c++) {
                int empty = 0;
                while (empty < size && !(piece[empty] >> c & 1)) empty++;
                if (empty == size) continue;
                auto& rows = columns[c];
                while (!rows.empty() && foam[rows.back()] == FULL) rows.pop_back();
                if (rows.empty()) continue;
                int top = lower_bound(left.begin(), left.end(), rows.back()) - left.begin();
                bottom = max(bottom, top + 1 - empty);
            }
            while ((int)left.size() < bottom + size) {
                left.push_back(foam.size());
                foam.push_back(0);
            }
            for (int i = 0; i < size; i++) {
                int number = left[bottom + i];
                foam[number] |= piece[i];
                for (int c = 0; c < WIDTH; c++)
                    if (piece[i] >> c & 1) columns[c].push_back(number);
            }
            auto from = left.begin() + bottom;
            left.erase(remove_if(from, from + size, [&](int n) { return foam[n] == FULL; }), from + size);
        }
        return left.size();
    }
};

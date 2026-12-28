#include <bits/stdc++.h>
using namespace std;

class Solution {
    unordered_map<int, vector<int>> columns;  // top first, so that the bottom is at the back

    // The piece at this place, or 0.
    int at(int column, int row) const {
        auto it = columns.find(column);
        if (it == columns.end() || row >= (int)it->second.size()) return 0;
        return it->second[it->second.size() - 1 - row];
    }

public:
    vector<int> firstLine(int k, vector<int>& moves) {
        for (size_t i = 0; i < moves.size(); i++) {
            int column = moves[i];
            columns[column].push_back(1 + i % 2);
            int height = columns[column].size();
            bool line[3] = {};

            // Only the run at the bottom of the column can have grown.
            int run = 1;
            while (run < k && at(column, run) == at(column, 0)) run++;
            if (run == k) line[at(column, 0)] = true;

            // Every piece of the column has new neighbours.
            for (int row = 0; row < height; row++) {
                int player = at(column, row), length = 1;
                for (int c = column - 1; length < k && at(c, row) == player; c--) length++;
                for (int c = column + 1; length < k && at(c, row) == player; c++) length++;
                if (length == k) line[player] = true;
            }

            vector<int> result = {(int)i + 1};
            for (int player : {1, 2}) {
                if (line[player]) result.push_back(player);
            }
            if (result.size() > 1) return result;
        }
        return {};
    }
};

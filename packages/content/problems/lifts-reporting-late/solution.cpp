#include <bits/stdc++.h>
using namespace std;

class LiftBoard {
    unordered_map<string, int> column;
    map<int, vector<int>> rows;  // minute -> open row
    int delay, newest = 0;

    vector<vector<int>> takeBelow(int limit) {
        vector<vector<int>> finished;
        while (!rows.empty() && rows.begin()->first < limit) {
            finished.push_back(move(rows.begin()->second));
            rows.erase(rows.begin());
        }
        return finished;
    }

public:
    LiftBoard(vector<string>& lifts, int delay) : delay(delay) {
        vector<string> sorted = lifts;
        sort(sorted.begin(), sorted.end());
        for (int i = 0; i < (int)sorted.size(); i++) column[sorted[i]] = i + 1;
    }

    vector<vector<int>> receive(vector<int>& minutes, vector<string>& names, vector<int>& riders) {
        for (size_t i = 0; i < minutes.size(); i++) {
            vector<int>& row = rows[minutes[i]];
            if (row.empty()) {
                row.assign(column.size() + 1, -1);
                row[0] = minutes[i];
            }
            row[column[names[i]]] = riders[i];
            newest = max(newest, minutes[i]);
        }
        return takeBelow(newest - delay);
    }

    vector<vector<int>> close() { return takeBelow(newest + 1); }
};

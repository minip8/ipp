#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> finalHeights(vector<int>& heights) {
        vector<int> row = heights;
        for (bool changed = true; changed;) {
            changed = false;
            vector<int> next = row;
            for (size_t i = 1; i + 1 < row.size(); i++) {
                if (row[i] < row[i - 1] && row[i] < row[i + 1]) next[i]++, changed = true;
                else if (row[i] > row[i - 1] && row[i] > row[i + 1]) next[i]--, changed = true;
            }
            row = next;
        }
        return row;
    }
};

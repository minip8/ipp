#include <bits/stdc++.h>
using namespace std;

class Solution {
    static vector<int> scale(int most) {
        vector<int> table(most + 1);
        for (int v = 0; v <= most; v++) table[v] = (v * 255 + most / 2) / most;
        return table;
    }

public:
    vector<int> widen(vector<int>& row, bool lowFirst) {
        const vector<int> five = scale(31), six = scale(63);
        vector<int> out;
        out.reserve(row.size() / 2 * 3);
        for (size_t i = 0; i < row.size(); i += 2) {
            int pixel = lowFirst ? row[i] | row[i + 1] << 8 : row[i] << 8 | row[i + 1];
            out.push_back(five[pixel >> 11]);
            out.push_back(six[pixel >> 5 & 63]);
            out.push_back(five[pixel & 31]);
        }
        return out;
    }
};

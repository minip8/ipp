#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> findLocalMinimum(int rows, int cols, const function<int(int, int)>& at) {
        int lo = 0, hi = cols - 1;
        while (true) {
            int j = lo + (hi - lo) / 2;
            int r = 0, v = at(0, j);
            for (int i = 1; i < rows; i++) {
                int x = at(i, j);
                if (x < v) v = x, r = i;
            }
            if (j > 0 && at(r, j - 1) < v) hi = j - 1;
            else if (j < cols - 1 && at(r, j + 1) < v) lo = j + 1;
            else return {r, j};
        }
    }
};

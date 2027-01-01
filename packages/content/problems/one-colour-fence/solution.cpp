#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long cheapestPaint(vector<int>& boards) {
        int n = boards.size(), start = 0;  // start of the current run
        long long best = LLONG_MAX;
        for (int i = 1; i <= n; i++) {
            if (i == n || boards[i] != boards[start]) {
                best = min(best, (long long)boards[start] * (n - (i - start)));
                start = i;
            }
        }
        return best;
    }
};

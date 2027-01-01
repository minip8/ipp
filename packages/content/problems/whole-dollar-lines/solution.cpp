#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> roundLines(vector<int>& cents, int total) {
        vector<int> dollars, partial;
        long long up = total;
        for (int i = 0; i < (int)cents.size(); i++) {
            dollars.push_back(cents[i] / 100);
            up -= dollars[i];
            if (cents[i] % 100) partial.push_back(i);
        }
        if (up < 0 || up > (long long)partial.size()) return {};
        // Stable, so earlier lines come first among equal fractions.
        stable_sort(partial.begin(), partial.end(), [&](int a, int b) { return cents[a] % 100 > cents[b] % 100; });
        for (int k = 0; k < up; k++) dollars[partial[k]]++;
        return dollars;
    }
};

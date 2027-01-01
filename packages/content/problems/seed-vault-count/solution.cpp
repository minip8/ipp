#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long countSeeds(vector<int>& levels, const function<int(const vector<int>&)>& peek) {
        if (count(levels.begin(), levels.end(), 0)) return 0;
        vector<int> address(levels.size(), 0);
        long long total = 0;
        while (true) {
            total += peek(address);
            int d = (int)levels.size() - 1;
            while (d >= 0 && address[d] == levels[d] - 1) address[d--] = 0;
            if (d < 0) return total;
            address[d]++;
        }
    }
};

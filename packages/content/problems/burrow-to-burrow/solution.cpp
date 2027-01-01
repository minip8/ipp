#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<long long> size;  // chambers in a system of each order

    string fromTop(int order, long long chamber) {
        string moves;
        long long top = 1;
        while (chamber != top) {
            long long firstRight = top + 1 + size[order - 1];
            if (chamber < firstRight) {
                moves += 'L';
                top++;
                order -= 1;
            } else {
                moves += 'R';
                top = firstRight;
                order -= 2;
            }
        }
        return moves;
    }

public:
    string route(int order, long long start, long long goal) {
        size = {1, 1};
        for (int k = 2; k <= order; k++) size.push_back(1 + size[k - 1] + size[k - 2]);
        string a = fromTop(order, start), b = fromTop(order, goal);
        size_t common = 0;
        while (common < a.size() && common < b.size() && a[common] == b[common]) common++;
        return string(a.size() - common, 'U') + b.substr(common);
    }
};

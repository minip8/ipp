#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long countDays(int start, int end, int most) {
        int size = max(start + most, end) + 2;  // one spare place above the highest count
        vector<long long> ways(size);
        ways[start] = 1;
        long long total = ways[end];
        for (int n = 1; n <= most; n++) {
            vector<long long> next(size);
            for (int c = 0; c + 1 < size; c++) next[c] = (c ? ways[c - 1] : 0) + ways[c + 1];
            ways = move(next);
            total += ways[end];
        }
        return total;
    }
};

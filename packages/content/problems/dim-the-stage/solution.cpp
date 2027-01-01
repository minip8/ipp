#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long leastLight(vector<int>& lamps, int presses) {
        long long total = accumulate(lamps.begin(), lamps.end(), 0LL);
        priority_queue<int> brightest(lamps.begin(), lamps.end());
        while (presses-- > 0 && brightest.top() > 0) {
            int b = brightest.top();
            brightest.pop();
            brightest.push(b / 2);
            total -= b - b / 2;
        }
        return total;
    }
};

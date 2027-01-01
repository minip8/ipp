#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long totalEcho(string tune) {
        int n = tune.size();
        vector<int> echo(n);
        echo[0] = n;
        long long total = n;
        int left = 0, right = 0;  // tune[left, right) matches the opening and reaches furthest right
        for (int i = 1; i < n; i++) {
            int k = i < right ? min(right - i, echo[i - left]) : 0;
            while (i + k < n && tune[k] == tune[i + k]) k++;
            echo[i] = k;
            if (i + k > right) left = i, right = i + k;
            total += k;
        }
        return total;
    }
};

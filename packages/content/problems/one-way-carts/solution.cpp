#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    bool canReach(string before, string after) {
        size_t n = before.size(), i = 0, j = 0;
        while (true) {
            while (i < n && before[i] == '.') i++;
            while (j < n && after[j] == '.') j++;
            if (i == n || j == n) return i == j;
            if (before[i] != after[j]) return false;
            if (before[i] == 'L' ? i < j : i > j) return false;
            i++;
            j++;
        }
    }
};

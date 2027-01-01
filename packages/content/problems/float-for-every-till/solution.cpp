#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> planMoves(vector<int>& cash, int minimum) {
        const size_t n = cash.size();
        vector<vector<int>> moves;
        size_t to = 0, from = 0;
        while (true) {
            while (to < n && cash[to] >= minimum) to++;
            while (from < n && cash[from] <= minimum) from++;
            if (to == n || from == n) return moves;
            int amount = min(minimum - cash[to], cash[from] - minimum);
            cash[to] += amount;
            cash[from] -= amount;
            moves.push_back({(int)from, (int)to, amount});
        }
    }
};

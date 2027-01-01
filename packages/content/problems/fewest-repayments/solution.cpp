#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestRepayments(int n, vector<vector<int>>& loans) {
        vector<long long> balance(n);
        for (auto& loan : loans) {
            balance[loan[0]] += loan[2];
            balance[loan[1]] -= loan[2];
        }
        balance.erase(remove(balance.begin(), balance.end(), 0LL), balance.end());
        int open = balance.size();
        vector<long long> total(1 << open);
        vector<int> groups(1 << open);  // most disjoint groups with sum 0 inside the set
        for (int people = 1; people < 1 << open; people++) {
            for (int i = 0; i < open; i++) {
                if (!(people >> i & 1)) continue;
                int rest = people ^ (1 << i);
                total[people] = total[rest] + balance[i];
                groups[people] = max(groups[people], groups[rest]);
            }
            if (total[people] == 0) groups[people]++;
        }
        return open - groups.back();
    }
};

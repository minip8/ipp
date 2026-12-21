#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int timeToInformAll(vector<int>& manager, vector<int>& informTime) {
        int n = manager.size(), head = 0;
        vector<vector<int>> children(n);
        for (int i = 0; i < n; i++) {
            if (manager[i] == -1) head = i;
            else children[manager[i]].push_back(i);
        }
        int best = 0;
        vector<pair<int, int>> stack{{head, 0}};
        while (!stack.empty()) {
            auto [node, t] = stack.back();
            stack.pop_back();
            best = max(best, t);
            for (int child : children[node]) stack.push_back({child, t + informTime[node]});
        }
        return best;
    }
};

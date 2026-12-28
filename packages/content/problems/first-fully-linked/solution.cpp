#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int firstLinked(int n, vector<vector<int>>& log) {
        sort(log.begin(), log.end());
        vector<set<int>> links(n);
        for (auto& change : log) {
            int a = change[2], b = change[3];
            if (!change[1]) {
                links[a].erase(b);
                links[b].erase(a);
                continue;
            }
            links[a].insert(b);
            links[b].insert(a);
            vector<bool> seen(n, false);
            vector<int> order = {0};
            seen[0] = true;
            for (size_t i = 0; i < order.size(); i++)
                for (int next : links[order[i]])
                    if (!seen[next]) {
                        seen[next] = true;
                        order.push_back(next);
                    }
            if ((int)order.size() == n) return change[0];
        }
        return -1;
    }
};

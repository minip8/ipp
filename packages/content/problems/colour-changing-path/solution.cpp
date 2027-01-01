#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int longestPath(vector<int>& parent, string colours) {
        int n = parent.size();
        vector<vector<int>> children(n);
        for (int i = 1; i < n; i++) children[parent[i]].push_back(i);
        vector<int> order = {0};  // top down
        order.reserve(n);
        for (int k = 0; k < (int)order.size(); k++)
            for (int child : children[order[k]]) order.push_back(child);

        vector<int> down(n, 1);  // lanterns on the longest colourful chain going down from here
        int best = 1;
        for (int k = n - 1; k >= 0; k--) {
            int node = order[k], first = 0, second = 0;
            for (int child : children[node]) {
                if (colours[child] == colours[node]) continue;
                if (down[child] > first) second = exchange(first, down[child]);
                else second = max(second, down[child]);
            }
            down[node] = first + 1;
            best = max(best, first + second + 1);
        }
        return best;
    }
};

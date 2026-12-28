#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int findRoot(vector<int>& colours, vector<vector<int>>& edges) {
        int n = colours.size();
        vector<int> parents(n), children(n);
        for (auto& e : edges) {
            int a = e[0], b = e[1];
            if (colours[a] == (colours[b] + 1) % 3) swap(a, b);
            if (colours[b] != (colours[a] + 1) % 3) return -1;
            if (++children[a] > 2 || ++parents[b] > 1) return -1;
        }
        return find(parents.begin(), parents.end(), 0) - parents.begin();
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<int> parent;

    int find(int x) {
        while (parent[x] != x) x = parent[x] = parent[parent[x]];
        return x;
    }

public:
    bool everyoneGetsOne(int lockers, vector<vector<int>>& wishes) {
        parent.resize(lockers);
        iota(parent.begin(), parent.end(), 0);
        vector<int> spare(lockers, 1);  // per root: lockers minus members of the component
        for (auto& w : wishes) {
            int a = find(w[0]), b = find(w[1]);
            if (a != b) {
                parent[a] = b;
                spare[b] += spare[a];
            }
            if (--spare[b] < 0) return false;
        }
        return true;
    }
};

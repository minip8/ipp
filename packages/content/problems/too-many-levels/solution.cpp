#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestRemovals(vector<int>& parent, int k) {
        int n = parent.size();
        vector<int> left(n, 0), height(n, 1), ready;  // left: children whose height is not known yet
        for (int i = 1; i < n; i++) left[parent[i]]++;
        for (int i = 1; i < n; i++)
            if (!left[i]) ready.push_back(i);
        int removed = 0;
        while (!ready.empty()) {
            int v = ready.back();
            ready.pop_back();
            if (height[v] > k) removed++;
            int p = parent[v];
            height[p] = max(height[p], height[v] + 1);
            if (--left[p] == 0 && p != 0) ready.push_back(p);
        }
        return removed;
    }
};

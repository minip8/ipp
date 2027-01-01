#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int earliestArrival(int n, vector<vector<int>>& sailings, int source, int target, int ready) {
        sort(sailings.begin(), sailings.end(), [](auto& a, auto& b) { return a[2] < b[2]; });
        vector<int> best(n, INT_MAX);
        best[source] = ready;
        for (auto& s : sailings)
            if (best[s[0]] <= s[2]) best[s[1]] = min(best[s[1]], s[3]);
        return best[target] == INT_MAX ? -1 : best[target];
    }
};

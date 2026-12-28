#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> splitStays(vector<vector<int>>& freeNights, int first, int last) {
        int n = freeNights.size();
        vector<int> reach(n), from(n);
        for (int i = 0; i < n; i++) {
            unordered_set<int> nights(freeNights[i].begin(), freeNights[i].end());
            reach[i] = first - 1;
            while (reach[i] < last && nights.count(reach[i] + 1)) reach[i]++;
            from[i] = last + 1;
            while (from[i] > first && nights.count(from[i] - 1)) from[i]--;
        }
        vector<vector<int>> pairs;
        for (int a = 0; a < n; a++)
            for (int b = 0; b < n; b++)
                if (a != b && reach[a] >= first && from[b] <= last && from[b] <= reach[a] + 1) pairs.push_back({a, b});
        return pairs;
    }
};

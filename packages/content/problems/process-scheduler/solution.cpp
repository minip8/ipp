#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> schedule(vector<int>& release, vector<int>& duration, vector<vector<int>>& dependencies) {
        int n = release.size();
        vector<int> waitingOn(n, 0);
        vector<vector<int>> dependents(n);
        for (auto& d : dependencies) {
            waitingOn[d[0]]++;
            dependents[d[1]].push_back(d[0]);
        }
        priority_queue<pair<int, int>, vector<pair<int, int>>, greater<>> available;  // (release, id)
        for (int i = 0; i < n; i++)
            if (waitingOn[i] == 0) available.push({release[i], i});
        long long time = 0;
        vector<int> order;
        while (!available.empty()) {
            auto [r, i] = available.top();
            available.pop();
            time = max(time, (long long)r) + duration[i];
            order.push_back(i);
            for (int a : dependents[i])
                if (--waitingOn[a] == 0) available.push({release[a], a});
        }
        if ((int)order.size() != n) order.clear();
        return order;
    }
};

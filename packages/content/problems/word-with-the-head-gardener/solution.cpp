#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long fewestBiscuits(vector<vector<int>>& contacts) {
        int n = contacts.size();
        vector<long long> cost(n, LLONG_MAX);
        priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> next;
        cost[0] = 0;
        next.push({0, 0});
        while (!next.empty()) {
            auto [paid, person] = next.top();
            next.pop();
            if (person == n - 1) return paid;
            if (paid > cost[person]) continue;
            for (int other : contacts[person]) {
                long long gap = person ? person - other : 0;
                if (paid + gap * gap < cost[other]) {
                    cost[other] = paid + gap * gap;
                    next.push({cost[other], other});
                }
            }
        }
        return -1;
    }
};

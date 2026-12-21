#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long highestBalance(int n, vector<vector<int>>& deposits) {
        vector<pair<long long, long long>> events;  // (position, change)
        events.reserve(deposits.size() * 2);
        for (auto& d : deposits) {
            events.push_back({d[0], d[2]});
            events.push_back({(long long)d[1] + 1, -(long long)d[2]});
        }
        sort(events.begin(), events.end());
        long long best = 0, running = 0;
        for (size_t i = 0; i < events.size();) {
            long long pos = events[i].first;
            while (i < events.size() && events[i].first == pos) running += events[i++].second;
            best = max(best, running);
        }
        return best;
    }
};

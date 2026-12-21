#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> completionTimes(vector<int>& arrivals, vector<int>& durations, int capacity) {
        deque<long long> inSystem;  // finish times of the request in service and those waiting
        long long lastFinish = 0;
        vector<long long> out;
        out.reserve(arrivals.size());
        for (size_t i = 0; i < arrivals.size(); i++) {
            long long t = arrivals[i];
            while (!inSystem.empty() && inSystem.front() <= t) inSystem.pop_front();
            if (!inSystem.empty() && (long long)inSystem.size() - 1 >= capacity) {
                out.push_back(-1);
                continue;
            }
            lastFinish = max(t, lastFinish) + durations[i];
            inSystem.push_back(lastFinish);
            out.push_back(lastFinish);
        }
        return out;
    }
};

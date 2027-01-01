#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long cheapestTrip(int n, vector<vector<int>>& channels, int start, int goal) {
        vector<vector<pair<int, int>>> edges(n);  // stage -> (next stage, cost)
        for (auto& c : channels) {
            edges[c[0]].push_back({c[1], 0});
            edges[c[1]].push_back({c[0], c[2]});
        }
        vector<long long> best(n, LLONG_MAX);
        priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> heap;
        best[start] = 0;
        heap.push({0, start});
        while (!heap.empty()) {
            auto [cost, stage] = heap.top();
            heap.pop();
            if (stage == goal) return cost;
            if (cost > best[stage]) continue;
            for (auto [to, fee] : edges[stage]) {
                if (cost + fee >= best[to]) continue;
                best[to] = cost + fee;
                heap.push({best[to], to});
            }
        }
        return -1;
    }
};

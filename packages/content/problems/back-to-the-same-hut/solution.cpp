#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> shortestTours(int n, vector<vector<int>>& runs) {
        vector<vector<pair<int, int>>> leaving(n);
        for (auto& r : runs) leaving[r[0]].push_back({r[1], r[2]});
        vector<int> tours(n);
        for (int home = 0; home < n; home++) tours[home] = tour(home, leaving);
        return tours;
    }

private:
    static int tour(int home, const vector<vector<pair<int, int>>>& leaving) {
        vector<int> reached(leaving.size(), INT_MAX);  // home stays open until a run leads back to it
        priority_queue<pair<int, int>, vector<pair<int, int>>, greater<>> open;
        auto leave = [&](int hut, int time) {
            for (auto [to, minutes] : leaving[hut])
                if (time + minutes < reached[to]) {
                    reached[to] = time + minutes;
                    open.push({reached[to], to});
                }
        };
        leave(home, 0);
        while (!open.empty()) {
            auto [time, hut] = open.top();
            open.pop();
            if (hut == home) return time;
            if (time == reached[hut]) leave(hut, time);
        }
        return 0;
    }
};

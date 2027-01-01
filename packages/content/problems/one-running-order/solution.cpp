#include <bits/stdc++.h>
using namespace std;

class RunningOrder {
    vector<int> order;
    bool only = true;

public:
    RunningOrder(vector<vector<int>>& lists) {
        unordered_map<int, vector<int>> after;
        unordered_map<int, int> waiting;  // act -> how many acts must still come before it
        for (auto& acts : lists) {
            for (size_t i = 0; i < acts.size(); i++) {
                waiting[acts[i]] += i > 0;
                if (i > 0) after[acts[i - 1]].push_back(acts[i]);
            }
        }
        priority_queue<int, vector<int>, greater<int>> ready;
        for (auto& [act, n] : waiting)
            if (n == 0) ready.push(act);
        while (!ready.empty()) {
            if (ready.size() > 1) only = false;
            int act = ready.top();
            ready.pop();
            order.push_back(act);
            for (int b : after[act])
                if (--waiting[b] == 0) ready.push(b);
        }
        if (order.size() < waiting.size()) {
            order.clear();
            only = false;
        }
    }

    vector<int> merged() { return order; }

    bool isOnly() { return only; }
};

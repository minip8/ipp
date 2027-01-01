#include <bits/stdc++.h>
using namespace std;

class RelayNetwork {
    vector<vector<pair<int, int>>> out;  // city -> (link number, next city)
    vector<int> delays;                  // link number -> current delay

public:
    RelayNetwork(int n, vector<vector<int>>& links) : out(n) {
        for (auto& l : links) {
            out[l[0]].push_back({(int)delays.size(), l[1]});
            delays.push_back(l[2]);
        }
    }

    void setDelay(int link, int delay) { delays[link] = delay; }

    vector<int> arrivals(int source) {
        vector<int> best(out.size(), -1);
        priority_queue<pair<int, int>, vector<pair<int, int>>, greater<>> heap;  // (time, city)
        best[source] = 0;
        heap.push({0, source});
        while (!heap.empty()) {
            auto [time, city] = heap.top();
            heap.pop();
            if (time > best[city]) continue;  // a faster way was found after this was pushed
            for (auto [link, next] : out[city]) {
                int t = time + delays[link];
                if (best[next] == -1 || t < best[next]) {
                    best[next] = t;
                    heap.push({t, next});
                }
            }
        }
        return best;
    }
};

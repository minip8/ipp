#include <bits/stdc++.h>
using namespace std;

class PodRouter {
    vector<vector<int>> points;
    set<int> healthy;
    map<int, int> ring;  // place -> pod, healthy pods only
    int last = -1;

public:
    PodRouter(vector<vector<int>>& points) : points(points) {
        for (int pod = 0; pod < (int)points.size(); pod++) setStatus(pod, "healthy");
    }

    void setStatus(int pod, string status) {
        if (status == "healthy") {
            healthy.insert(pod);
            for (int at : points[pod]) ring[at] = pod;
        } else {
            healthy.erase(pod);
            for (int at : points[pod]) ring.erase(at);
        }
    }

    int next() {
        if (healthy.empty()) return -1;
        auto it = healthy.upper_bound(last);
        if (it == healthy.end()) it = healthy.begin();
        return last = *it;
    }

    int route(int key) {
        if (ring.empty()) return -1;
        auto it = ring.lower_bound(key);
        if (it == ring.end()) it = ring.begin();
        return it->second;
    }
};

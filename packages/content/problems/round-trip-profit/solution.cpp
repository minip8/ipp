#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> profitableLoop(int n, vector<vector<int>>& offers) {
        const double eps = 1e-9;
        vector<double> weight;
        for (auto& o : offers) weight.push_back(log((double)o[2] / o[3]));
        vector<double> dist(n, 0.0);  // as if a virtual source reached every currency
        vector<int> pred(n, -1);
        int late = -1;
        for (int round = 0; round < n; round++) {
            late = -1;
            for (size_t i = 0; i < offers.size(); i++) {
                int from = offers[i][0], to = offers[i][1];
                if (dist[from] + weight[i] < dist[to] - eps) {
                    dist[to] = dist[from] + weight[i];
                    pred[to] = from;
                    late = to;
                }
            }
            if (late == -1) return {};
        }
        for (int i = 0; i < n; i++) late = pred[late];  // now certainly on the cycle
        vector<int> loop;
        int at = late;
        do {
            loop.push_back(at);
            at = pred[at];
        } while (at != late);
        reverse(loop.begin(), loop.end());
        rotate(loop.begin(), min_element(loop.begin(), loop.end()), loop.end());
        return loop;
    }
};

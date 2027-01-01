#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> planLoads(vector<int>& ready, int fee, int capacity) {
        int n = ready.size();
        vector<long long> best(n + 1, 0);  // cost of firing pots i to the end
        vector<int> size(n);
        for (int i = n - 1; i >= 0; i--) {
            best[i] = LLONG_MAX;
            long long waiting = 0;
            for (int j = i; j < min(n, i + capacity); j++) {
                if (j > i) waiting += (long long)(j - i) * (ready[j] - ready[j - 1]);
                long long cost = fee + waiting + best[j + 1];
                if (cost <= best[i]) {
                    best[i] = cost;
                    size[i] = j - i + 1;
                }
            }
        }
        vector<int> loads;
        for (int i = 0; i < n; i += size[i]) loads.push_back(size[i]);
        return loads;
    }
};

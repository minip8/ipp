#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> group(vector<vector<int>>& coffees, vector<vector<int>>& start) {
        const size_t dims = coffees[0].size();
        // A centre is the sums of the scores and the number of coffees to divide them by.
        struct Centre {
            vector<long long> sums;
            long long n;
        };
        vector<Centre> centres;
        for (auto& s : start) centres.push_back({vector<long long>(s.begin(), s.end()), 1});
        vector<int> groups;
        while (true) {
            vector<int> now;
            for (auto& coffee : coffees) {
                int best = -1;
                long long bestD = 0, bestN = 1;  // squared distance is bestD / bestN^2
                for (size_t g = 0; g < centres.size(); g++) {
                    const auto& [sums, n] = centres[g];
                    long long d = 0;
                    for (size_t i = 0; i < dims; i++) d += (coffee[i] * n - sums[i]) * (coffee[i] * n - sums[i]);
                    // At most 4 * (300 * 1000)^2 * 300^2, about 3.3 * 10^16.
                    if (best < 0 || d * bestN * bestN < bestD * n * n) {
                        best = static_cast<int>(g);
                        bestD = d;
                        bestN = n;
                    }
                }
                now.push_back(best);
            }
            if (now == groups) return groups;
            groups = now;
            for (size_t g = 0; g < centres.size(); g++) {
                Centre moved{vector<long long>(dims, 0), 0};
                for (size_t c = 0; c < coffees.size(); c++)
                    if (groups[c] == static_cast<int>(g)) {
                        for (size_t i = 0; i < dims; i++) moved.sums[i] += coffees[c][i];
                        moved.n++;
                    }
                if (moved.n) centres[g] = moved;
            }
        }
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
    // Rounds towards minus infinity; b > 0.
    static long long floorDiv(long long a, long long b) { return a / b - (a % b < 0); }

public:
    vector<long long> trueValues(vector<vector<int>>& points, vector<int>& readings, bool extend) {
        map<int, pair<long long, int>> measured;  // dial -> sum, count
        for (auto& p : points) {
            auto& [sum, count] = measured[p[0]];
            sum += p[1];
            count++;
        }
        vector<long long> xs, ys;
        for (auto& [x, entry] : measured) {
            xs.push_back(x);
            ys.push_back(floorDiv(entry.first, entry.second));
        }
        int n = xs.size();
        if (n == 1) return vector<long long>(readings.size(), ys[0]);

        vector<long long> answer;
        for (long long x : readings) {
            if (!extend) x = clamp(x, xs[0], xs[n - 1]);
            int i = upper_bound(xs.begin(), xs.end(), x) - xs.begin() - 1;
            i = clamp(i, 0, n - 2);
            answer.push_back(ys[i] + floorDiv((ys[i + 1] - ys[i]) * (x - xs[i]), xs[i + 1] - xs[i]));
        }
        return answer;
    }
};

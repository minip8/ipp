#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int bestScore(vector<int>& points) {
        int n = points.size();
        vector<bool> composite(n, false);
        for (int p = 2; p * p < n; p++)
            if (!composite[p])
                for (int multiple = p * p; multiple < n; multiple += p) composite[multiple] = true;
        vector<int> lucky;
        for (int p = 3; p < n; p += 10)
            if (!composite[p]) lucky.push_back(p);

        vector<int> best(n);  // best[i]: highest score with the counter on square i
        best[0] = points[0];
        for (int i = 1; i < n; i++) {
            int before = best[i - 1];
            for (int p : lucky) {
                if (p > i) break;
                before = max(before, best[i - p]);
            }
            best[i] = before + points[i];
        }
        return best[n - 1];
    }
};

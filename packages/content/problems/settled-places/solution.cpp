#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> settledPlaces(int n, vector<vector<int>>& results) {
        vector<vector<int>> beaten(n);
        for (auto& r : results) beaten[r[0]].push_back(r[1]);

        vector<int> stronger(n), weaker(n);
        for (int p = 0; p < n; p++) {
            vector<char> seen(n);
            vector<int> stack{p};
            seen[p] = 1;
            while (!stack.empty()) {
                int at = stack.back();
                stack.pop_back();
                for (int q : beaten[at]) {
                    if (seen[q]) continue;
                    seen[q] = 1;
                    weaker[p]++;
                    stronger[q]++;
                    stack.push_back(q);
                }
            }
        }

        vector<int> places(n);
        for (int p = 0; p < n; p++)
            if (stronger[p] + weaker[p] == n - 1) places[p] = stronger[p] + 1;
        return places;
    }
};

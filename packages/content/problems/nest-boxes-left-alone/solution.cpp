#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> boxesLeftAlone(int boxes, vector<vector<int>>& visits, int span, vector<int>& checks) {
        sort(visits.begin(), visits.end(), [](auto& a, auto& b) { return a[1] < b[1]; });
        vector<int> order(checks.size());
        iota(order.begin(), order.end(), 0);
        sort(order.begin(), order.end(), [&](int a, int b) { return checks[a] < checks[b]; });

        vector<int> inside(boxes + 1), answer(checks.size());  // inside: visits per box in the window
        int alone = boxes;
        size_t first = 0, after = 0;  // the window is visits[first..after)
        for (int i : order) {
            int t = checks[i];
            for (; after < visits.size() && visits[after][1] <= t; after++)
                if (inside[visits[after][0]]++ == 0) alone--;
            for (; first < after && visits[first][1] < t - span; first++)
                if (--inside[visits[first][0]] == 0) alone++;
            answer[i] = alone;
        }
        return answer;
    }
};

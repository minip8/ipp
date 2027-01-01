#include <bits/stdc++.h>
using namespace std;

class Solution {
    static constexpr int LEVELS = 30;  // 10^9 < 2^30: after 30 blasts every chamber is empty

public:
    long long mostGems(vector<int>& parent, vector<int>& gems, int wages) {
        int n = parent.size();
        vector<vector<int>> children(n);
        vector<int> order;
        for (int i = 0; i < n; i++) {
            if (parent[i] < 0) order.push_back(i);
            else children[parent[i]].push_back(i);
        }
        for (int k = 0; k < (int)order.size(); k++)
            for (int c : children[order[k]]) order.push_back(c);

        // below[u][h]: most gems from all chambers below u, after h blasts in u or above it
        vector<array<long long, LEVELS + 1>> below(n);
        for (auto& sums : below) sums.fill(0);
        long long answer = 0;
        for (int k = n - 1; k >= 0; k--) {
            int u = order[k];
            for (int h = 0; h < LEVELS; h++) {
                long long byHand = (long long)(gems[u] >> h) - wages + below[u][h];
                long long dynamite = (gems[u] >> (h + 1)) + below[u][h + 1];
                long long best = max(byHand, dynamite);
                if (parent[u] >= 0) below[parent[u]][h] += best;
                else if (h == 0) answer = best;
            }
        }
        return answer;
    }
};

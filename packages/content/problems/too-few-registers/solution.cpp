#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> assignRegisters(int n, vector<vector<int>>& clashes, int k) {
        vector<vector<int>> near(n);
        for (auto& c : clashes) {
            near[c[0]].push_back(c[1]);
            near[c[1]].push_back(c[0]);
        }
        vector<int> left(n);  // clashes with variables not yet removed
        set<int> easy;
        set<pair<int, int>> hard;  // (-left, variable)
        for (int v = 0; v < n; v++) {
            left[v] = near[v].size();
            if (left[v] < k) easy.insert(v);
            else hard.insert({-left[v], v});
        }
        vector<bool> removed(n);
        vector<int> order;
        while (!easy.empty() || !hard.empty()) {
            int v;
            if (!easy.empty()) {
                v = *easy.begin();
                easy.erase(easy.begin());
            } else {
                v = hard.begin()->second;
                hard.erase(hard.begin());
            }
            removed[v] = true;
            order.push_back(v);
            for (int u : near[v]) {
                if (removed[u]) continue;
                if (left[u] >= k) hard.erase({-left[u], u});
                left[u]--;
                if (left[u] >= k) hard.insert({-left[u], u});
                else easy.insert(u);
            }
        }
        vector<int> reg(n, -1);
        vector<int> takenBy(k, -1);  // the last variable that found this register taken
        for (int i = n - 1; i >= 0; i--) {
            int v = order[i];
            for (int u : near[v])
                if (reg[u] >= 0) takenBy[reg[u]] = v;
            for (int r = 0; r < k && reg[v] < 0; r++)
                if (takenBy[r] != v) reg[v] = r;
        }
        return reg;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int mostCrates(vector<int>& weight, vector<int>& limit) {
        int n = weight.size();
        vector<pair<long long, int>> crates(n);  // weight + limit, weight
        for (int i = 0; i < n; i++) crates[i] = {(long long)weight[i] + limit[i], weight[i]};
        sort(crates.begin(), crates.end());

        priority_queue<int> used;
        long long total = 0;
        for (auto [most, w] : crates) {
            used.push(w);
            total += w;
            if (total > most) {
                total -= used.top();
                used.pop();
            }
        }
        return used.size();
    }
};

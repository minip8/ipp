#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long leastMinutes(vector<vector<int>>& minutes) {
        long long total = 0;
        vector<int> change;  // what moving a helper from picking to packing adds
        for (auto& m : minutes) {
            total += m[0];
            change.push_back(m[1] - m[0]);
        }
        auto half = change.begin() + change.size() / 2;
        nth_element(change.begin(), half, change.end());
        return accumulate(change.begin(), half, total);
    }
};

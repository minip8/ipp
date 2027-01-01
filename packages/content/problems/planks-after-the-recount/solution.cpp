#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> finalStock(vector<vector<int>>& stock, vector<vector<int>>& recounts) {
        unordered_map<int, int> count;
        for (auto& s : stock) count[s[0]] = s[1];
        for (auto& r : recounts) {
            if (r[1] == 0) count.erase(r[0]);
            else count[r[0]] = r[1];
        }
        vector<vector<int>> result;
        for (auto& [length, c] : count) result.push_back({length, c});
        sort(result.begin(), result.end());
        return result;
    }
};

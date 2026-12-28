#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> squash(vector<vector<int>>& first, vector<vector<int>>& second) {
        vector<vector<int>> out;
        out.reserve(first.size() + second.size());
        size_t i = 0, d = 0;  // d: pairs of second written so far, each pushing first one further
        while (i < first.size() || d < second.size()) {
            if (i == first.size() || (d < second.size() && second[d][0] <= first[i][0] + (int)d)) {
                out.push_back(second[d++]);
            } else {
                out.push_back({first[i][0] + (int)d, first[i][1]});
                i++;
            }
        }
        return out;
    }
};

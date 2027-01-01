#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> readKnobs(vector<long long>& words, vector<vector<int>>& knobs) {
        vector<long long> values;
        values.reserve(knobs.size());
        for (auto& k : knobs) {
            uint32_t word = words[k[0]];
            // The width is at least 1, so this shift stays between 0 and 31.
            uint32_t mask = ~uint32_t{0} >> (32 - k[2]);
            values.push_back((word >> k[1]) & mask);
        }
        return values;
    }
};

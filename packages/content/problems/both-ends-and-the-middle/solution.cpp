#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long countEchoes(vector<int>& change) {
        map<pair<int, long long>, int> starts;  // (value, sum the days before a partner must have) -> days
        long long echoes = 0, total = 0;
        for (int value : change) {
            auto it = starts.find({value, total});
            if (it != starts.end()) echoes += it->second;
            total += value;
            starts[{value, total + value}]++;
        }
        return echoes;
    }
};

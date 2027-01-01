#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int endOfRuns(vector<int>& toMine, vector<int>& toCamp, int runs) {
        int now = 0;
        size_t i = 0, j = 0;  // first opening of each gate that may still be used
        auto pass = [&](const vector<int>& gate, size_t& at) {
            while (at < gate.size() && gate[at] < now) at++;
            if (at == gate.size()) return false;
            now = gate[at++];
            return true;
        };
        while (runs-- > 0)
            if (!pass(toMine, i) || !pass(toCamp, j)) return -1;
        return now;
    }
};

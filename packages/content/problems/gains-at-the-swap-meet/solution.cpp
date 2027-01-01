#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> gains(vector<string>& log) {
        unordered_map<string, long long> held;
        long long gain = 0;
        vector<long long> told;
        for (const string& line : log) {
            istringstream parts(line);
            string what, card;
            long long number;
            parts >> what;
            if (what == "tell") {
                told.push_back(gain);
                continue;
            }
            parts >> card >> number;
            // A trade at the going price swaps equal values, so only a shift changes the gain.
            if (what == "shift") gain += held[card] * number;
            else held[card] += what == "in" ? number : -number;
        }
        return told;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> compareRings(vector<vector<int>>& pairs) {
        vector<string> words;
        words.reserve(pairs.size());
        for (auto& p : pairs) {
            // At most 8 * 10^18, which still fits a signed 64-bit integer.
            long long dx = (long long)p[0] - p[3], dy = (long long)p[1] - p[4];
            long long sum = (long long)p[2] + p[5], diff = (long long)p[2] - p[5];
            long long dist = dx * dx + dy * dy, far = sum * sum, near = diff * diff;
            if (dist == 0) words.push_back(diff == 0 ? "same" : "concentric");
            else if (dist == far) words.push_back("outside");
            else if (dist == near) words.push_back("inside");
            else if (near < dist && dist < far) words.push_back("crossing");
            else words.push_back("apart");
        }
        return words;
    }
};

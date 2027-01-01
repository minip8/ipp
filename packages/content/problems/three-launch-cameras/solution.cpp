#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> mergeTimes(vector<int>& a, vector<int>& b, vector<int>& c) {
        const long long DONE = LLONG_MAX;  // larger than any time, so a finished list is never the smallest
        size_t i = 0, j = 0, k = 0;
        auto front = [&](const vector<int>& times, size_t at) { return at < times.size() ? times[at] : DONE; };

        vector<int> merged;
        while (true) {
            long long smallest = min({front(a, i), front(b, j), front(c, k)});
            if (smallest == DONE) return merged;
            merged.push_back(smallest);
            while (front(a, i) == smallest) i++;
            while (front(b, j) == smallest) j++;
            while (front(c, k) == smallest) k++;
        }
    }
};

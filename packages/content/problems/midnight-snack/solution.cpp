#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int arrivals(vector<int>& children, int parent, vector<int>& turns, int kitchen, int seconds) {
        turns.push_back(seconds);
        int count = 0;
        for (long long p : children) {
            long long w = parent, now = 0;
            bool left = true;
            for (int turn : turns) {
                long long d = min(turn, seconds) - now;
                bool seen = left ? p < w : p > w;
                long long wait = !seen ? 0 : min(d, llabs(p - w));
                p += d - wait;
                w += left ? -d : d;
                now += d;
                left = !left;
            }
            count += p >= kitchen;
        }
        return count;
    }
};

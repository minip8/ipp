#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long mostCoins(vector<int>& crates, int buyers) {
        // The lowest level with at most `buyers` pumpkins that cost more than it.
        long long low = 0, high = *max_element(crates.begin(), crates.end());
        while (low < high) {
            long long level = (low + high) / 2, above = 0;
            for (int c : crates) above += max(0LL, c - level);
            if (above <= buyers) high = level;
            else low = level + 1;
        }
        long long coins = 0, left = buyers;
        for (int c : crates) {
            if (c <= low) continue;
            coins += (c + low + 1) * (c - low) / 2;
            left -= c - low;
        }
        return coins + left * low;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long touchingPairs(vector<vector<int>>& centres) {
        const long long WIDE = 4000000007LL;  // more than the range of y, so every point has its own key
        unordered_map<long long, long long> stickers;
        stickers.reserve(centres.size() * 2);
        for (auto& c : centres) stickers[c[0] * WIDE + c[1]]++;
        long long pairs = 0;
        for (auto& [key, count] : stickers) {
            pairs += count * (count - 1) / 2;
            for (int dx = 0; dx <= 2; dx++)
                for (int dy = dx == 0 ? 1 : -2; dy <= 2; dy++) {
                    auto it = stickers.find(key + dx * WIDE + dy);
                    if (it != stickers.end()) pairs += count * it->second;
                }
        }
        return pairs;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long bestWalk(vector<int>& tiles) {
        unordered_map<int, long long> lowest;  // number on a tile -> smallest sum of the tiles before one showing it
        long long total = 0, best = tiles[0];
        for (int x : tiles) {
            auto it = lowest.try_emplace(x, total).first;
            it->second = min(it->second, total);
            total += x;
            best = max(best, total - it->second);
        }
        return best;
    }
};

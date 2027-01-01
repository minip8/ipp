#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestChanges(string bunch) {
        array<int, 26> counts{};
        for (char kind : bunch) counts[kind - 'a']++;
        int best = bunch.size();
        for (int target : counts) {
            if (target == 0) continue;
            int cost = 0;
            for (int c : counts) cost += min(c, abs(c - target));
            best = min(best, cost);
        }
        return best;
    }
};

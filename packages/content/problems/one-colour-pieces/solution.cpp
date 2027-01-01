#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countPieces(string lamps) {
        long long total = 0, run = 0;
        for (size_t i = 0; i < lamps.size(); i++) {
            run = i > 0 && lamps[i] == lamps[i - 1] ? run + 1 : 1;
            total += run;  // pieces that end at lamp i
        }
        return total % 1'000'000'007;
    }
};

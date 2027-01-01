#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string afterTheDraw(string shutters, vector<int>& tickets) {
        int huts = shutters.size();
        int top = *max_element(tickets.begin(), tickets.end());
        vector<int> drawn(top + 1);
        for (int t : tickets) drawn[t]++;

        vector<char> composite(top + 1);
        for (int p = 2; p <= top; p++) {
            if (composite[p]) continue;
            int walks = 0;
            for (int m = p; m <= top; m += p) {
                composite[m] = true;
                walks += drawn[m];
            }
            if (walks % 2 == 0) continue;
            for (int hut = p; hut <= huts; hut += p) shutters[hut - 1] ^= 1;  // '0' <-> '1'
        }
        return shutters;
    }
};

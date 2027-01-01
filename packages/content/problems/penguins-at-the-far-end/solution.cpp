#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long mostClaps(string lane) {
        long long claps = 0, penguins = 0;
        for (size_t i = 0; i < lane.size(); i++) {
            if (lane[i] == 'P') {
                penguins++;
                continue;
            }
            claps += penguins;  // each penguin so far crosses this square
            bool runStarts = i > 0 && lane[i - 1] == 'P';
            if (runStarts) claps += penguins;  // and crosses the run in a slide of its own
        }
        return claps;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int mostFlies(string pond) {
        bool frogSeen[3] = {};  // for each remainder of the pad number
        int flies = 0;
        for (size_t i = 0; i < pond.size(); i++) {
            if (pond[i] == 'F') frogSeen[i % 3] = true;
            else if (pond[i] == '*' && frogSeen[i % 3]) flies++;
        }
        return flies;
    }
};

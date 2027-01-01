#include <bits/stdc++.h>
using namespace std;

class Solution {
    static char opposite(char move) {
        switch (move) {
            case 'U': return 'D';
            case 'D': return 'U';
            case 'L': return 'R';
            default: return 'L';
        }
    }

public:
    string tidyMoves(string moves) {
        string kept;
        for (char move : moves) {
            if (!kept.empty() && kept.back() == opposite(move)) kept.pop_back();
            else kept.push_back(move);
        }
        return kept;
    }
};

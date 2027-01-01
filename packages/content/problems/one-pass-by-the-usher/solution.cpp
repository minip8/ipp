#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int possibleCounts(string& seats) {
        int gain = 0, loss = 0;          // best over all stretches, the empty one included
        int gainHere = 0, lossHere = 0;  // best over stretches that end at this seat, or empty
        for (char seat : seats) {
            int change = seat == 'D' ? 1 : -1;
            gainHere = max(0, gainHere + change);
            lossHere = max(0, lossHere - change);
            gain = max(gain, gainHere);
            loss = max(loss, lossHere);
        }
        return gain + loss + 1;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int mostPairs(string tulips) {
        int red = -1, yellow = -1;  // most pairs in a row that ends in this colour; the first tulip makes it 0
        for (char t : tulips) {
            if (t == 'R') red = max(red + 1, yellow);
            else yellow = max(yellow + 1, red);
        }
        return max(red, yellow);
    }
};

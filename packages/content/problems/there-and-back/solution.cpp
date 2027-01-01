#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int cheapestTrip(vector<int>& out, vector<int>& back, int nights) {
        int cheapestOut = INT_MAX, best = INT_MAX;
        for (int day = nights; day < (int)back.size(); day++) {
            cheapestOut = min(cheapestOut, out[day - nights]);
            best = min(best, cheapestOut + back[day]);
        }
        return best == INT_MAX ? -1 : best;
    }
};

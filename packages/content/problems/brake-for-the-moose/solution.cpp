#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    bool mustBrake(int speed, int distance, int deceleration) {
        // speed^2 / (2 * deceleration) >= distance; both sides stay below 2^63.
        return 1LL * speed * speed >= 2LL * deceleration * distance;
    }
};

#include <bits/stdc++.h>
using namespace std;

class TargetWatch {
    int target, k;
    int run = 0;  // target readings in a row up to now, never above k

public:
    TargetWatch(int target, int k) : target(target), k(k) {}

    bool add(int reading) {
        run = reading == target ? min(run + 1, k) : 0;
        return run == k;
    }
};

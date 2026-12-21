#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int findLocalMinimum(int n, const function<int(int)>& at) {
        // Invariant: [lo, hi] contains a local minimum (each end is below its outside neighbour).
        int lo = 0, hi = n - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (at(mid) < at(mid + 1)) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int findSheep(int n, const function<int(long long)>& listen) {
        long long lo = 0, hi = n, here = 0;  // the sheep is at a post from lo to hi
        listen(here);
        while (lo < hi) {
            // The mirror image of the last place: the middle of the two is the middle of lo..hi.
            const long long next = lo + hi - here, sum = lo + hi;
            const int heard = listen(next);
            if (heard == 0) return static_cast<int>(sum / 2);
            if ((heard > 0) == (next > here)) lo = sum / 2 + 1;  // nearer to the right one of the two
            else hi = (sum - 1) / 2;
            here = next;
        }
        return static_cast<int>(lo);
    }
};

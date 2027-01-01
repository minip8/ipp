#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countBatches(int n, const function<int(int)>& read) {
        int count = 0;
        long long start = 0;
        while (start < n) {
            count++;
            int number = read((int)start);
            // Gallop: jar `same` is in this batch; stop when jar `start + step` is not.
            long long same = start, step = 1;
            while (start + step < n && read((int)(start + step)) == number) {
                same = start + step;
                step *= 2;
            }
            long long end = min<long long>(start + step, n);
            while (end - same > 1) {
                long long mid = (same + end) / 2;
                if (read((int)mid) == number) same = mid;
                else end = mid;
            }
            start = end;
        }
        return count;
    }
};

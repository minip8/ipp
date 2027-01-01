#include <bits/stdc++.h>
using namespace std;

class Solution {
    // The shortest time, in intervals, as a fraction {a, b}. {1, 0} stands for "none found yet".
    pair<long long, long long> best{1, 0};

    // Tries every stretch that starts on a boundary.
    void startOnBoundary(const vector<int>& metres, long long stretch) {
        size_t end = 0;         // the interval in which the stretch ends
        long long covered = 0;  // metres from the start to the beginning of interval `end`
        for (size_t start = 0; start < metres.size(); start++) {
            while (end < metres.size() && covered + metres[end] < stretch) covered += metres[end++];
            if (end == metres.size()) return;
            long long d = metres[end];
            long long a = (long long)(end - start) * d + stretch - covered;
            if (a * best.second < best.first * d) best = {a, d};
            if (end > start) covered -= metres[start];
            else end++;
        }
    }

public:
    vector<int> fastestStretch(vector<int>& metres, int stretch) {
        startOnBoundary(metres, stretch);
        startOnBoundary(vector<int>(metres.rbegin(), metres.rend()), stretch);
        auto [a, b] = best;
        if (b == 0) return {};
        long long top = stretch * b, bottom = 10 * a, g = gcd(top, bottom);
        return {(int)(top / g), (int)(bottom / g)};
    }
};

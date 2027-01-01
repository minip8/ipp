#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<long long>> scan(vector<int>& points) {
        size_t n = points.size(), m = 1;
        while (m < n) m *= 2;
        vector<long long> card(points.begin(), points.end());
        card.resize(m);
        for (size_t half = 1; half < m; half *= 2)
            for (size_t right = 2 * half - 1; right < m; right += 2 * half) card[right] += card[right - half];
        vector<long long> up = card;
        card[m - 1] = 0;
        for (size_t half = m / 2; half > 0; half /= 2)
            for (size_t right = 2 * half - 1; right < m; right += 2 * half) {
                long long left = card[right - half];
                card[right - half] = card[right];
                card[right] += left;
            }
        vector<long long> totals(n);
        for (size_t i = 0; i < n; i++) totals[i] = card[i] + points[i];
        return {up, card, totals};
    }
};

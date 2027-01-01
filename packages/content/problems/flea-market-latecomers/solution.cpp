#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> mostItems(vector<int>& prices, vector<int>& starts, vector<int>& budgets) {
        int n = prices.size(), q = starts.size();
        vector<int> byPrice(n), rank(n), order(q), answer(q);
        iota(byPrice.begin(), byPrice.end(), 0);
        sort(byPrice.begin(), byPrice.end(), [&](int a, int b) { return pair(prices[a], a) < pair(prices[b], b); });
        for (int r = 0; r < n; r++) rank[byPrice[r]] = r + 1;
        iota(order.begin(), order.end(), 0);
        sort(order.begin(), order.end(), [&](int a, int b) { return starts[a] > starts[b]; });

        // Fenwick trees over the price ranks of the stalls added so far.
        vector<int> count(n + 1, 0);
        vector<long long> cost(n + 1, 0);
        int top = 1;
        while (top * 2 <= n) top *= 2;
        int added = n;
        for (int j : order) {
            while (added > starts[j]) {
                added--;
                for (int r = rank[added]; r <= n; r += r & -r) {
                    count[r]++;
                    cost[r] += prices[added];
                }
            }
            long long left = budgets[j];
            for (int at = 0, step = top; step; step /= 2) {
                if (at + step <= n && cost[at + step] <= left) {
                    at += step;
                    left -= cost[at];
                    answer[j] += count[at];
                }
            }
        }
        return answer;
    }
};

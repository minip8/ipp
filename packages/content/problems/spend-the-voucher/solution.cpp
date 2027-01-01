#include <bits/stdc++.h>
using namespace std;

class Solution {
    // All sums of prices[from, to) that are at most the voucher, in increasing order.
    static vector<long long> sums(const vector<int>& prices, size_t from, size_t to, long long voucher) {
        vector<long long> out{0};
        for (size_t i = from; i < to; i++) {
            vector<long long> with, merged;
            for (long long s : out)
                if (s + prices[i] <= voucher) with.push_back(s + prices[i]);
            merged.reserve(out.size() + with.size());
            merge(out.begin(), out.end(), with.begin(), with.end(), back_inserter(merged));
            out = move(merged);
        }
        return out;
    }

public:
    int mostSpent(vector<int>& prices, int voucher) {
        size_t half = prices.size() / 2;
        auto left = sums(prices, 0, half, voucher), right = sums(prices, half, prices.size(), voucher);
        long long best = 0;
        size_t j = right.size() - 1;
        for (long long s : left) {
            while (s + right[j] > voucher) j--;  // right[0] is 0 and s fits, so this stops
            best = max(best, s + right[j]);
        }
        return (int)best;
    }
};

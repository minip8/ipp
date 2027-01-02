#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> firstTwo(const vector<int>& orders, int atOnce, function<int(int order)> arrival) {
        const size_t n = orders.size();
        vector<int> minutes(n, INT_MAX);  // each thread writes only the places that it took
        atomic<size_t> next{0};
        {
            vector<jthread> workers;
            for (int w = 0; w < atOnce; ++w)
                workers.emplace_back([&] {
                    for (size_t i; (i = next++) < n;) {
                        try {
                            minutes[i] = arrival(orders[i]);
                        } catch (...) {
                            // stays INT_MAX: after all others
                        }
                    }
                });
        }  // joins all workers

        vector<size_t> place(n);
        iota(place.begin(), place.end(), 0);
        const size_t k = min<size_t>(2, n);
        partial_sort(place.begin(), place.begin() + static_cast<ptrdiff_t>(k), place.end(),
                     [&](size_t a, size_t b) { return tie(minutes[a], a) < tie(minutes[b], b); });
        vector<int> first;
        for (size_t i = 0; i < k; ++i) first.push_back(orders[place[i]]);
        return first;
    }
};

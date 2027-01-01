#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long leastWalking(vector<int>& tickets) {
        vector<int> order(tickets.size());
        iota(order.begin(), order.end(), 0);
        // Equal tickets must keep their order, hence stable.
        stable_sort(order.begin(), order.end(), [&](int a, int b) { return tickets[a] < tickets[b]; });
        long long steps = 0;
        for (int hook = 0; hook < (int)order.size(); hook++) steps += abs(order[hook] - hook);
        return steps;
    }
};

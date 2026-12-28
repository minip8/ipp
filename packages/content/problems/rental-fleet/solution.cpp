#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> assignCars(vector<vector<int>>& rentals) {
        int n = rentals.size();
        vector<int> order(n), car(n);
        iota(order.begin(), order.end(), 0);
        stable_sort(order.begin(), order.end(), [&](int a, int b) { return rentals[a][0] < rentals[b][0]; });
        priority_queue<pair<int, int>, vector<pair<int, int>>, greater<>> out;  // (dropoff, car)
        priority_queue<int, vector<int>, greater<>> idle;
        int fleet = 0;
        for (int i : order) {
            while (!out.empty() && out.top().first <= rentals[i][0]) {
                idle.push(out.top().second);
                out.pop();
            }
            if (idle.empty()) {
                car[i] = ++fleet;
            } else {
                car[i] = idle.top();
                idle.pop();
            }
            out.push({rentals[i][1], car[i]});
        }
        return car;
    }
};

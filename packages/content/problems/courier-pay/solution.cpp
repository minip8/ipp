#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long totalPay(vector<vector<int>>& orders, vector<vector<int>>& busy, int rate) {
        map<int, array<int, 3>> changes;  // time -> change in active orders, waits, busy ranges
        for (auto& o : orders) {
            changes[o[0]][0]++;
            changes[o[3]][0]--;
            changes[o[1]][1]++;
            changes[o[2]][1]--;
        }
        for (auto& b : busy) {
            changes[b[0]][2]++;
            changes[b[1]][2]--;
        }
        long long units = 0, before = 0, active = 0, waiting = 0, peak = 0;
        for (auto& [time, change] : changes) {
            units += (time - before) * (waiting ? waiting : active) * (peak ? 2 : 1);
            before = time;
            active += change[0];
            waiting += change[1];
            peak += change[2];
        }
        return units * rate;
    }
};

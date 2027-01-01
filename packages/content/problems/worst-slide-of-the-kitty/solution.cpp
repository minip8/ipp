#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> worstSlide(vector<int>& balance) {
        vector<long long> best = {0, -1, -1};
        int high = 0;  // first day with the highest balance so far
        for (int day = 0; day < (int)balance.size(); day++) {
            if (balance[day] > balance[high]) high = day;
            long long loss = (long long)balance[high] - balance[day];
            if (loss > best[0]) best = {loss, high, day};
        }
        return best;
    }
};

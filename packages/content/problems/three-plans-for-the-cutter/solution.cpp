#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<long long> bestPay(vector<int>& times, vector<int>& pays, int minutes) {
        long long oneJob = 0;
        vector<long long> once(minutes + 1), mix(minutes + 1);  // most pay within m minutes
        for (size_t i = 0; i < times.size(); i++) {
            int t = times[i];
            long long pay = pays[i];
            oneJob = max(oneJob, minutes / t * pay);
            // downwards: once[m - t] is without this job
            for (int m = minutes; m >= t; m--) once[m] = max(once[m], once[m - t] + pay);
            // upwards: mix[m - t] may contain this job
            for (int m = t; m <= minutes; m++) mix[m] = max(mix[m], mix[m - t] + pay);
        }
        return {oneJob, once[minutes], mix[minutes]};
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int mostParcels(int limit, vector<int>& packed, vector<int>& parcels) {
        long long room = limit - accumulate(packed.begin(), packed.end(), 0LL);
        sort(parcels.begin(), parcels.end());
        int added = 0;
        for (int weight : parcels) {
            if (weight > room) break;
            room -= weight;
            added++;
        }
        return added;
    }
};

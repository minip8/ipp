#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int firstMissing(vector<int>& weights) {
        sort(weights.begin(), weights.end());
        long long reach = 0;  // every total from 1 to reach can be made
        for (int w : weights) {
            if (w > reach + 1) return (int)(reach + 1);
            reach += w;
        }
        return -1;
    }
};

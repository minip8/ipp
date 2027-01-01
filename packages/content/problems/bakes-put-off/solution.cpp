#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestPutOff(vector<int>& flour) {
        long long store = 0;
        int putOff = 0;
        priority_queue<int> bakes;  // amounts used, largest on top
        for (int change : flour) {
            store += change;
            if (change < 0) bakes.push(-change);
            if (store < 0) {
                store += bakes.top();
                bakes.pop();
                putOff++;
            }
        }
        return putOff;
    }
};

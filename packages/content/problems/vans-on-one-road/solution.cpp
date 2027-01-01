#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long shortestDriving(vector<int>& vans, vector<int>& drops) {
        priority_queue<int, vector<int>, greater<int>> places(vans.begin(), vans.end());
        long long total = 0;
        for (int drop : drops) {
            total += places.top() + (long long)drop;
            places.pop();
            places.push(drop);
        }
        return total;
    }
};

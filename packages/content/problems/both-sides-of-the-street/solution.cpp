#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> arrange(vector<int>& houses) {
        auto south = partition(houses.begin(), houses.end(), [](int h) { return h % 2 == 0; });
        sort(houses.begin(), south);
        sort(south, houses.end());
        return houses;
    }
};

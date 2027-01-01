#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    bool canShow(int a, int b, int x, int y) {
        while (x > a && y > b) {
            if (x > y)
                x %= y;
            else
                y %= x;
        }
        if (x == a && y >= b) return (y - b) % a == 0;
        if (y == b && x >= a) return (x - a) % b == 0;
        return false;
    }
};

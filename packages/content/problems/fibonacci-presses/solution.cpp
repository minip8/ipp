#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestPresses(int x) {
        int a = 0, b = 1;  // neighbouring Fibonacci numbers with a <= x
        while (b < x) {
            int next = a + b;
            a = b;
            b = next;
        }
        return min(x - a, b - x);
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string largestLeft(string digits) {
        if (count(digits.begin(), digits.end(), '2') % 2) digits.erase(digits.rfind('2'), 1);
        if (count(digits.begin(), digits.end(), '1') % 2) digits.erase(digits.find('1'), 1);
        return digits;
    }
};

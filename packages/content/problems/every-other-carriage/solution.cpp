#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> regroup(vector<int>& next, vector<int>& prev, int head) {
        if (head == -1 || next[head] == -1) return {next, prev};
        int even = head, firstOdd = next[head], odd = firstOdd;  // the last carriage of each chain
        while (odd != -1 && next[odd] != -1) {
            int newEven = next[odd], newOdd = next[newEven];
            next[even] = newEven;
            prev[newEven] = even;
            next[odd] = newOdd;
            if (newOdd != -1) prev[newOdd] = odd;
            even = newEven;
            odd = newOdd;
        }
        next[even] = firstOdd;
        prev[firstOdd] = even;
        return {next, prev};
    }
};

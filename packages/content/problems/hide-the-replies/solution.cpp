#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> hide(vector<int>& parent, vector<int>& visible, int index) {
        vector<int> state = visible;  // 0 hidden, 1 not decided yet, 2 stays
        state[index] = 0;
        for (int start = 0; start < (int)parent.size(); start++) {
            int i = start;
            while (i != -1 && state[i] == 1) i = parent[i];
            int verdict = i == -1 ? 2 : state[i];
            for (i = start; i != -1 && state[i] == 1; i = parent[i]) state[i] = verdict;
        }
        for (int& s : state) s = s ? 1 : 0;
        return state;
    }
};

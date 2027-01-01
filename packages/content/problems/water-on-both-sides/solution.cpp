#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> withView(vector<int>& heights) {
        int n = heights.size();
        vector<char> view(n);
        for (int i = 0, highest = 0; i < n; i++) {
            if (heights[i] > highest) view[i] = true;
            highest = max(highest, heights[i]);
        }
        for (int i = n - 1, highest = 0; i >= 0; i--) {
            if (heights[i] > highest) view[i] = true;
            highest = max(highest, heights[i]);
        }
        vector<int> answer;
        for (int i = 0; i < n; i++)
            if (view[i]) answer.push_back(i);
        return answer;
    }
};

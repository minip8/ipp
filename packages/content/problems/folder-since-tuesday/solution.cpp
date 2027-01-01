#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> changes(vector<vector<string>>& before, vector<vector<string>>& after) {
        sort(before.begin(), before.end());
        sort(after.begin(), after.end());
        vector<string> lines;
        size_t i = 0, j = 0;
        while (i < before.size() || j < after.size()) {
            int order = i == before.size()  ? 1
                        : j == after.size() ? -1
                                            : before[i][0].compare(after[j][0]);
            if (order < 0) {
                lines.push_back("- " + before[i++][0]);
            } else if (order > 0) {
                lines.push_back("+ " + after[j++][0]);
            } else {
                if (before[i][1] != after[j][1]) lines.push_back("~ " + before[i][0]);
                i++;
                j++;
            }
        }
        return lines;
    }
};

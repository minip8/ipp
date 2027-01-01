#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> lineStarts(vector<string>& words, vector<string>& line, int gap) {
        int n = words.size(), m = line.size();
        // nearest[j]: smallest index after i from which line[j..] can be matched.
        vector<int> nearest(m, n + gap), starts;
        for (int i = n - 1; i >= 0; i--) {
            // First to last, so that nearest[j + 1] is still about indices after i.
            for (int j = 0; j < m; j++) {
                if (words[i] == line[j] && (j == m - 1 || nearest[j + 1] <= i + gap)) nearest[j] = i;
            }
            if (nearest[0] == i) starts.push_back(i);
        }
        reverse(starts.begin(), starts.end());
        return starts;
    }
};

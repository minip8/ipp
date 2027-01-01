#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int longestRide(string path, int k) {
        int n = path.size();
        vector<int> endsBefore(n + 1), startsAt(n + 1);  // smooth runs ending at i - 1 and starting at i
        for (int i = 0; i < n; i++) endsBefore[i + 1] = path[i] == '1' ? endsBefore[i] + 1 : 0;
        for (int i = n - 1; i >= 0; i--) startsAt[i] = path[i] == '1' ? startsAt[i + 1] + 1 : 0;
        int best = 0;
        for (int i = 0; i + k <= n; i++) best = max(best, endsBefore[i] + k + startsAt[i + k]);
        return best;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int earliestStart(vector<vector<int>>& shifts, int k, int d) {
        sort(shifts.begin(), shifts.end());
        map<int, int> changes;  // time -> change in the number of lifeguards
        int guard = -1, until = -1;
        for (auto& s : shifts) {
            if (s[0] != guard) guard = s[0], until = -1;
            int start = max(s[1], until);  // keep only the part this lifeguard has not covered yet
            if (start < s[2]) {
                changes[start]++;
                changes[s[2]]--;
                until = s[2];
            }
        }
        int count = 0, since = -1;  // since: where the current good stretch began, or -1
        for (auto& [time, change] : changes) {
            count += change;
            if (count >= k) {
                if (since < 0) since = time;
            } else if (since >= 0) {
                if (time - since >= d) return since;
                since = -1;
            }
        }
        return -1;
    }
};

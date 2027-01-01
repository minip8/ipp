#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long closestSplit(vector<int>& parent, vector<int>& staff) {
        int n = parent.size();
        vector<vector<int>> below(n);
        for (int i = 1; i < n; i++) below[parent[i]].push_back(i);
        vector<int> order = {0};  // every unit after the one it reports to
        for (int i = 0; i < (int)order.size(); i++)
            for (int unit : below[order[i]]) order.push_back(unit);
        vector<long long> people(staff.begin(), staff.end());
        for (int i = n - 1; i > 0; i--) people[parent[order[i]]] += people[order[i]];
        long long best = people[0];
        for (int i = 1; i < n; i++) best = min(best, llabs(people[0] - 2 * people[i]));
        return best;
    }
};

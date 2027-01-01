#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<vector<int>> early, late;  // parts printed before and after each job, in order
    vector<int> order;

    void printBlock(int i) {
        for (int part : early[i]) printBlock(part);
        order.push_back(i);
        for (int part : late[i]) printBlock(part);
    }

public:
    vector<int> printOrder(vector<string>& texts, vector<vector<int>>& jobs) {
        int n = jobs.size();
        vector<int> byCreated(n);
        iota(byCreated.begin(), byCreated.end(), 0);
        sort(byCreated.begin(), byCreated.end(), [&](int a, int b) { return jobs[a][5] < jobs[b][5]; });

        set<pair<string, int>> seen;
        vector<int> sheet;
        vector<char> onSheet(n, 0);
        for (int i : byCreated) {
            if (jobs[i][0] || jobs[i][3] != -1) continue;
            if (!seen.insert({texts[i], jobs[i][1]}).second) continue;
            sheet.push_back(i);
            onSheet[i] = 1;
        }
        auto day = [&](int i) { return jobs[i][1] == -1 ? INT_MAX : jobs[i][1]; };
        sort(sheet.begin(), sheet.end(), [&](int a, int b) {
            return make_tuple(day(a), -jobs[a][4], jobs[a][5]) < make_tuple(day(b), -jobs[b][4], jobs[b][5]);
        });

        early.assign(n, {});
        late.assign(n, {});
        order.clear();
        vector<int> top;
        for (int i : sheet) {
            int parent = jobs[i][2];
            if (parent == -1 || !onSheet[parent]) top.push_back(i);
            else if (day(i) < day(parent)) early[parent].push_back(i);
            else late[parent].push_back(i);
        }
        for (int i : top) printBlock(i);
        return order;
    }
};

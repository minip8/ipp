#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> setList(vector<vector<string>>& wishes) {
        unordered_map<string, vector<string>> after;
        unordered_map<string, int> before;
        for (auto& wish : wishes) {
            for (size_t i = 0; i < wish.size(); i++) {
                before[wish[i]] += i > 0;
                if (i > 0) after[wish[i - 1]].push_back(wish[i]);
            }
        }
        priority_queue<string, vector<string>, greater<string>> free;
        for (auto& [song, count] : before)
            if (count == 0) free.push(song);
        vector<string> order;
        while (!free.empty()) {
            string song = free.top();
            free.pop();
            order.push_back(song);
            for (auto& other : after[song])
                if (--before[other] == 0) free.push(other);
        }
        if (order.size() != before.size()) return {};
        return order;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> pages(vector<int>& sellers, int size) {
        int n = sellers.size();
        vector<int> next(n, -1);  // the next advert of the same seller
        unordered_map<int, int> last;
        priority_queue<int, vector<int>, greater<int>> ready;  // best remaining advert of each seller
        for (int i = 0; i < n; i++) {
            auto [it, isNew] = last.try_emplace(sellers[i], i);
            if (isNew) {
                ready.push(i);
            } else {
                next[it->second] = i;
                it->second = i;
            }
        }

        auto take = [&] {
            int advert = ready.top();
            ready.pop();
            return advert;
        };
        vector<vector<int>> result;
        while (!ready.empty()) {
            vector<int> page;
            while (!ready.empty() && (int)page.size() < size) page.push_back(take());
            for (int advert : page) {
                if (next[advert] >= 0) ready.push(next[advert]);
            }
            // There is room only if every seller is on the page already.
            while (!ready.empty() && (int)page.size() < size) {
                page.push_back(take());
                if (next[page.back()] >= 0) ready.push(next[page.back()]);
            }
            result.push_back(page);
        }
        return result;
    }
};

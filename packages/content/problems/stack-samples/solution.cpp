#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> callEvents(vector<vector<string>>& samples) {
        vector<string> events, running;
        for (auto& sample : samples) {
            size_t same = 0;
            while (same < running.size() && same < sample.size() && running[same] == sample[same]) same++;
            while (running.size() > same) {
                events.push_back("< " + running.back());
                running.pop_back();
            }
            for (size_t i = same; i < sample.size(); i++) {
                events.push_back("> " + sample[i]);
                running.push_back(sample[i]);
            }
        }
        return events;
    }
};

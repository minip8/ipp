#include <bits/stdc++.h>
using namespace std;

class StoryNights {
    using Entry = pair<int, string>;  // negated votes, title: the best story comes first
    set<Entry> waiting, told;
    unordered_map<string, int> votesOf;

public:
    StoryNights(vector<string>& titles, vector<int>& votes) {
        for (size_t i = 0; i < titles.size(); i++) {
            votesOf[titles[i]] = votes[i];
            waiting.insert({-votes[i], titles[i]});
        }
    }

    string tell() {
        if (waiting.empty()) swap(waiting, told);
        Entry best = *waiting.begin();
        waiting.erase(waiting.begin());
        told.insert(best);
        return best.second;
    }

    void vote(string title, int count) {
        int& votes = votesOf[title];
        set<Entry>& group = waiting.erase({-votes, title}) ? waiting : told;
        group.erase({-votes, title});
        group.insert({-count, title});
        votes = count;
    }
};

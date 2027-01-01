#include <bits/stdc++.h>
using namespace std;

class Solution {
    vector<set<string>> choices;  // for each kind, its parts
    set<pair<string, string>> clash;
    vector<string> chosen;
    vector<vector<string>> found;

    void build() {
        if (chosen.size() == choices.size()) {
            found.push_back(chosen);
            return;
        }
        for (auto& part : choices[chosen.size()]) {
            bool fits = none_of(chosen.begin(), chosen.end(), [&](auto& other) { return clash.count({other, part}); });
            if (!fits) continue;
            chosen.push_back(part);
            build();
            chosen.pop_back();
        }
    }

public:
    vector<vector<string>> puppets(vector<vector<string>>& parts, vector<vector<string>>& clashes) {
        map<string, set<string>> byKind;
        for (auto& p : parts) byKind[p[0]].insert(p[1]);
        for (auto& [kind, names] : byKind) choices.push_back(names);
        for (auto& c : clashes) {
            clash.insert({c[0], c[1]});
            clash.insert({c[1], c[0]});
        }
        build();
        return found;
    }
};

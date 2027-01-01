#include <bits/stdc++.h>
using namespace std;

class ChatStats {
    unordered_map<int, unordered_set<int>> contacts;
    set<pair<int, int>> ranking;  // (-circle, user) for every user with a contact

    void add(int user, int other) {
        auto& known = contacts[user];
        int before = (int)known.size();
        if (!known.insert(other).second) return;
        ranking.erase({-before, user});
        ranking.insert({-before - 1, user});
    }

public:
    ChatStats() {}

    void send(int sender, vector<int>& receivers) {
        for (int receiver : receivers) {
            add(sender, receiver);
            add(receiver, sender);
        }
    }

    int widest() { return ranking.empty() ? -1 : ranking.begin()->second; }

    vector<int> top(int k) {
        vector<int> users;
        for (auto it = ranking.begin(); it != ranking.end() && (int)users.size() < k; ++it) users.push_back(it->second);
        return users;
    }
};

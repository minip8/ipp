#include <bits/stdc++.h>
using namespace std;

class RepeatFilter {
    using Id = pair<int, int>;  // time, arrival
    struct Alert {
        string text;
        bool repeated = false;
    };

    long long window, delay, latest = 0;
    int arrivals = 0;
    map<Id, Alert> held;
    unordered_map<string, set<Id>> byText;

    vector<string> showBefore(long long limit) {
        vector<string> out;
        while (!held.empty() && held.begin()->first.first < limit) {
            auto& [id, alert] = *held.begin();
            if (!alert.repeated) out.push_back(alert.text);
            auto same = byText.find(alert.text);
            same->second.erase(id);
            if (same->second.empty()) byText.erase(same);
            held.erase(held.begin());
        }
        return out;
    }

public:
    RepeatFilter(int window, int delay) : window(window), delay(delay) {}

    vector<string> receive(int time, string text) {
        Id id{time, arrivals++};
        Alert& alert = held[id];
        alert.text = text;
        auto& same = byText[text];
        auto it = same.insert(id).first;
        auto compare = [&](const Id& other) {
            if (abs((long long)other.first - time) <= window) alert.repeated = held[other].repeated = true;
        };
        if (it != same.begin()) compare(*prev(it));
        if (next(it) != same.end()) compare(*next(it));

        latest = max<long long>(latest, time);
        return showBefore(latest - delay - window);
    }

    vector<string> close() { return showBefore(LLONG_MAX); }
};

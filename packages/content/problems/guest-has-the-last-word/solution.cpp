#include <bits/stdc++.h>
using namespace std;

class RoomSettings {
    unordered_map<string, int> rankOf;
    map<string, map<int, string, greater<int>>> settings;  // key -> rank -> value, highest rank first

public:
    RoomSettings(vector<string>& levels, vector<int>& ranks) {
        for (size_t i = 0; i < levels.size(); i++) rankOf[levels[i]] = ranks[i];
    }

    bool create(string level, string key, string value) {
        return settings[key].emplace(rankOf[level], value).second;
    }

    string read(string key) {
        auto it = settings.find(key);
        return it == settings.end() ? "" : it->second.begin()->second;
    }

    bool update(string level, string key, string value) {
        auto it = settings.find(key);
        if (it == settings.end()) return false;
        auto at = it->second.find(rankOf[level]);
        if (at == it->second.end()) return false;
        at->second = value;
        return true;
    }

    bool remove(string level, string key) {
        auto it = settings.find(key);
        if (it == settings.end() || !it->second.erase(rankOf[level])) return false;
        if (it->second.empty()) settings.erase(it);
        return true;
    }

    vector<vector<string>> listAll() {
        vector<vector<string>> pairs;
        for (auto& [key, values] : settings) pairs.push_back({key, values.begin()->second});
        return pairs;
    }
};

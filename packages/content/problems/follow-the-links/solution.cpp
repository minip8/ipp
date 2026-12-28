#include <bits/stdc++.h>
using namespace std;

class Solution {
    unordered_map<string, string> links;
    unordered_map<string, vector<string>> resolved;
    unordered_set<string> open;

    static string join(const vector<string>& names) {
        string path;
        for (auto& name : names) path += "/" + name;
        return path.empty() ? "/" : path;
    }

    // Follows `path` from the directory `at`, which it updates. False on a cycle.
    bool follow(vector<string>& at, const string& path) {
        stringstream names(path);
        string name;
        while (getline(names, name, '/')) {
            if (name.empty() || name == ".") continue;
            if (name == "..") {
                if (!at.empty()) at.pop_back();
                continue;
            }
            at.push_back(name);
            string place = join(at);
            if (!links.count(place)) continue;
            if (!resolved.count(place)) {
                if (!open.insert(place).second) return false;
                vector<string> end;
                if (!follow(end, links[place])) return false;
                open.erase(place);
                resolved[place] = end;
            }
            at = resolved[place];
        }
        return true;
    }

public:
    string changeDirectory(string current, string target, vector<vector<string>>& linkList) {
        for (auto& l : linkList) links[l[0]] = l[1];
        vector<string> at;
        if (target[0] != '/') {
            stringstream names(current);
            string name;
            while (getline(names, name, '/'))
                if (!name.empty()) at.push_back(name);
        }
        return follow(at, target) ? join(at) : "";
    }
};

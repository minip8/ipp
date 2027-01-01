#include <bits/stdc++.h>
using namespace std;

class Settings {
    static void put(string& out, const string& s) {
        out += to_string(s.size());
        out += ':';
        out += s;
    }

    static string take(const string& in, size_t& at) {
        size_t colon = in.find(':', at);
        size_t length = stoul(in.substr(at, colon - at));
        at = colon + 1 + length;
        return in.substr(colon + 1, length);
    }

public:
    string save(const map<string, string>& settings) {
        string out;
        for (auto& [key, value] : settings) {
            put(out, key);
            put(out, value);
        }
        return out;
    }

    map<string, string> load(const string& saved) {
        map<string, string> settings;
        for (size_t at = 0; at < saved.size();) {
            string key = take(saved, at);
            settings[key] = take(saved, at);
        }
        return settings;
    }
};

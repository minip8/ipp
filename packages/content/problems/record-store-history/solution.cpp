#include <bits/stdc++.h>
using namespace std;

class RecordStore {
    struct Version {
        int start;
        long long end;  // no longer there from this time on
        string value;   // empty: removed
    };
    using Versions = vector<Version>;  // oldest first
    unordered_map<string, map<string, Versions>> records;

    static string valueAt(const Versions& versions, int time) {
        auto it = upper_bound(versions.begin(), versions.end(), time,
                              [](int t, const Version& v) { return t < v.start; });
        if (it == versions.begin() || time >= prev(it)->end) return "";
        return prev(it)->value;
    }

public:
    void set(int time, string key, string field, string value, int ttl) {
        records[key][field].push_back({time, ttl ? (long long)time + ttl : LLONG_MAX, value});
    }

    bool replace(int time, string key, string field, string expected, string value, int ttl) {
        if (get(time, key, field) != expected) return false;
        set(time, key, field, value, ttl);
        return true;
    }

    bool remove(int time, string key, string field) {
        if (get(time, key, field).empty()) return false;
        set(time, key, field, "", 0);
        return true;
    }

    string get(int time, string key, string field) { return getAt(time, key, field, time); }

    vector<string> scan(int time, string key, string prefix) {
        vector<string> found;
        auto record = records.find(key);
        if (record == records.end()) return found;
        auto& fields = record->second;
        for (auto it = fields.lower_bound(prefix); it != fields.end(); ++it) {
            if (it->first.compare(0, prefix.size(), prefix) != 0) break;
            string value = valueAt(it->second, time);
            if (!value.empty()) found.push_back(it->first + "=" + value);
        }
        return found;
    }

    string getAt(int time, string key, string field, int asOf) {
        auto record = records.find(key);
        if (record == records.end()) return "";
        auto versions = record->second.find(field);
        return versions == record->second.end() ? "" : valueAt(versions->second, asOf);
    }
};

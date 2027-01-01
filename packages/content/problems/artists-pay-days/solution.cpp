#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Calendar {
        long long first, every, hold;
    };
    struct Group {
        long long cents = 0;
        string ids;
    };

public:
    vector<string> payList(vector<string>& artists, vector<string>& sales) {
        unordered_map<string, Calendar> calendars;
        for (auto& line : artists) {
            istringstream in(line);
            string name;
            Calendar c;
            in >> name >> c.first >> c.every >> c.hold;
            calendars[name] = c;
        }
        map<pair<long long, string>, Group> groups;  // (pay day, artist)
        for (auto& line : sales) {
            istringstream in(line);
            string id, name;
            long long day, cents;
            in >> id >> name >> day >> cents;
            const Calendar& c = calendars[name];
            long long cleared = day + c.hold, payDay = c.first;
            if (cleared >= c.first) payDay += ((cleared - c.first) / c.every + 1) * c.every;
            Group& g = groups[{payDay, name}];
            g.cents += cents;
            if (!g.ids.empty()) g.ids += ',';
            g.ids += id;
        }
        vector<string> out;
        for (auto& [key, g] : groups) {
            string rest = to_string(g.cents % 100);
            if (rest.size() < 2) rest = "0" + rest;
            out.push_back(to_string(key.first) + " " + key.second + " " + to_string(g.cents / 100) + "." + rest + " " + g.ids);
        }
        return out;
    }
};

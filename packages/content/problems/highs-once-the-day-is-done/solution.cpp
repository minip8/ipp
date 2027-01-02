#include <bits/stdc++.h>
using namespace std;

class DailyHighs {
    struct Day {
        string name, date;
        optional<int> temperature, power;
    };
    list<Day> days;  // the open days, in the order in which they began
    unordered_map<string, list<Day>::iterator> dayOf;

    static string show(const Day& d) {
        auto text = [](const optional<int>& high) { return high ? to_string(*high) : string(); };
        return d.name + "," + d.date + "," + text(d.temperature) + "," + text(d.power);
    }

    static void raise(optional<int>& high, const string& field) {
        if (!field.empty()) high = max(high.value_or(INT_MIN), stoi(field));
    }

public:
    vector<string> feed(string line) {
        array<string, 4> fields;
        size_t i = 0;
        for (char c : line) {
            if (c == ',') i++;
            else fields[i] += c;
        }
        const auto& [name, date, temperature, power] = fields;
        vector<string> done;
        auto it = dayOf.find(name);
        if (it != dayOf.end() && it->second->date != date) {
            done.push_back(show(*it->second));
            days.erase(it->second);
            dayOf.erase(it);
            it = dayOf.end();
        }
        if (it == dayOf.end()) it = dayOf.emplace(name, days.insert(days.end(), Day{name, date, {}, {}})).first;
        raise(it->second->temperature, temperature);
        raise(it->second->power, power);
        return done;
    }

    vector<string> end() {
        vector<string> done;
        for (const Day& d : days) done.push_back(show(d));
        days.clear();
        dayOf.clear();
        return done;
    }
};

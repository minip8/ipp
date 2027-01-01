#include <bits/stdc++.h>
using namespace std;

class HostelLog {
    struct Line {
        int time, guest, group;
    };
    struct Span {
        int first = INT_MAX, last = 0, present = 0;
    };
    unordered_map<int, vector<int>> guests;  // id -> {arrived, left}
    unordered_map<int, Span> groups;

    static Line parse(const string& text) {
        Line line;
        char comma;
        istringstream(text) >> line.time >> comma >> line.guest >> comma >> line.group;
        return line;
    }

public:
    HostelLog(vector<string>& arrivals, vector<string>& departures) {
        for (auto& text : arrivals) {
            Line line = parse(text);
            guests[line.guest] = {line.time, 0};
            Span& span = groups[line.group];
            span.first = min(span.first, line.time);
            span.present++;
        }
        for (auto& text : departures) {
            Line line = parse(text);
            guests[line.guest][1] = line.time;
            Span& span = groups[line.group];
            span.last = max(span.last, line.time);
            span.present--;
        }
    }

    vector<int> guest(int id) {
        auto it = guests.find(id);
        return it == guests.end() ? vector<int>{0, 0} : it->second;
    }

    vector<int> group(int id) {
        auto it = groups.find(id);
        if (it == groups.end()) return {0, 0};
        return {it->second.first, it->second.present ? 0 : it->second.last};
    }
};

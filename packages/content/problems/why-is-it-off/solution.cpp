#include <bits/stdc++.h>
using namespace std;

class Rollouts {
    struct Rule {
        set<string> countries;
        map<string, vector<int>> lowest;  // platform -> version
    };
    unordered_map<string, Rule> rules;
    unordered_map<string, set<string>> needs, neededBy;

    static vector<string> split(const string& text, char by) {
        vector<string> out;
        stringstream in(text);
        for (string part; getline(in, part, by);) out.push_back(part);
        return out;
    }

    static string trim(const string& s) {
        size_t from = s.find_first_not_of(' ');
        return from == string::npos ? "" : s.substr(from, s.find_last_not_of(' ') - from + 1);
    }

    static vector<int> parseVersion(const string& text) {
        vector<int> out;
        for (auto& part : split(text, '.')) out.push_back(stoi(part));
        out.resize(4);
        return out;
    }

    static string join(const set<string>& names) {
        string out;
        for (auto& n : names) out += (out.empty() ? "" : ", ") + n;
        return out;
    }

    // The features in `among` from which one gets to `feature`, and the feature itself.
    set<string> leadingTo(const string& feature, const set<string>& among) {
        set<string> seen{feature};
        vector<string> stack{feature};
        while (!stack.empty()) {
            string f = stack.back();
            stack.pop_back();
            for (auto& n : neededBy[f])
                if (among.count(n) && seen.insert(n).second) stack.push_back(n);
        }
        return seen;
    }

    bool hasCycle(const set<string>& among) {
        unordered_map<string, int> open;
        vector<string> ready;
        for (auto& f : among) {
            for (auto& n : needs[f]) open[f] += among.count(n);
            if (!open[f]) ready.push_back(f);
        }
        size_t removed = 0;
        while (!ready.empty()) {
            string f = ready.back();
            ready.pop_back();
            removed++;
            for (auto& n : neededBy[f])
                if (among.count(n) && --open[n] == 0) ready.push_back(n);
        }
        return removed < among.size();
    }

public:
    Rollouts(vector<string>& rollouts, string needsText) {
        for (auto& line : rollouts) {
            auto parts = split(line, ';');
            Rule& rule = rules[parts[0]];
            for (auto& c : split(parts[1], ',')) rule.countries.insert(c);
            for (auto& v : split(parts[2], ',')) {
                auto pair = split(v, ':');
                rule.lowest[pair[0]] = parseVersion(pair[1]);
            }
        }
        for (auto& raw : split(needsText, '\n')) {
            string line = trim(raw);
            if (line.empty() || line[0] == '#') continue;
            size_t colon = line.find(':');
            string feature = trim(line.substr(0, colon));
            for (auto& part : split(line.substr(colon + 1), ',')) {
                string name = trim(part);
                if (name.empty()) continue;
                needs[feature].insert(name);
                neededBy[name].insert(feature);
            }
        }
    }

    string check(string feature, string country, string platform, string version, vector<string>& active) {
        Rule& rule = rules[feature];
        bool badCountry = !rule.countries.count("*") && !rule.countries.count(country);
        auto lowest = rule.lowest.find(platform);
        bool badVersion = lowest == rule.lowest.end() || parseVersion(version) < lowest->second;
        if (badCountry) return badVersion ? "off: country, version" : "off: country";
        if (badVersion) return "off: version";

        set<string> have(active.begin(), active.end()), found, missing;
        vector<string> stack{feature};
        while (!stack.empty()) {
            string f = stack.back();
            stack.pop_back();
            for (auto& n : needs[f]) {
                if (have.count(n)) continue;
                if (!rules.count(n)) missing.insert(n);
                else if (found.insert(n).second) stack.push_back(n);
            }
        }
        if (found.count(feature)) return "off: cycle " + join(leadingTo(feature, found));
        if (hasCycle(found)) return "off: leads to cycle";
        if (!missing.empty()) return "off: missing " + join(missing);
        return "on";
    }
};

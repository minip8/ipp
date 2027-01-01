#include <bits/stdc++.h>
using namespace std;

class VillageArchive {
    using Props = vector<string>;  // "key=value", sorted
    using Targets = unordered_map<string, shared_ptr<Props>>;

    unordered_map<string, string> reverseOf;
    unordered_map<string, Props> entries;
    unordered_map<string, unordered_map<string, Targets>> ties;  // both sides of a tie share one Props

    // '=' sorts before every letter, so sorting the texts sorts by key.
    static Props sorted(Props props) {
        sort(props.begin(), props.end());
        return props;
    }

    const Targets* targets(const string& source, const string& relation) const {
        auto s = ties.find(source);
        if (s == ties.end()) return nullptr;
        auto r = s->second.find(relation);
        return r == s->second.end() ? nullptr : &r->second;
    }

public:
    VillageArchive(vector<vector<string>>& reverses) {
        for (auto& pair : reverses) {
            reverseOf[pair[0]] = pair[1];
            reverseOf[pair[1]] = pair[0];
        }
    }

    bool put(string name, vector<string>& props) {
        return entries.insert_or_assign(name, sorted(props)).second;
    }

    vector<string> describe(string name) {
        auto it = entries.find(name);
        return it == entries.end() ? vector<string>{} : it->second;
    }

    bool connect(string source, string relation, string target, vector<string>& props) {
        if (!entries.count(source) || !entries.count(target)) return false;
        auto record = make_shared<Props>(sorted(props));
        ties[source][relation][target] = record;
        if (auto it = reverseOf.find(relation); it != reverseOf.end()) ties[target][it->second][source] = record;
        return true;
    }

    bool disconnect(string source, string relation, string target) {
        if (!linked(source, relation, target)) return false;
        ties[source][relation].erase(target);
        if (auto it = reverseOf.find(relation); it != reverseOf.end()) ties[target][it->second].erase(source);
        return true;
    }

    bool linked(string source, string relation, string target) {
        const Targets* found = targets(source, relation);
        return found && found->count(target);
    }

    vector<string> outgoing(string source, string relation) {
        const Targets* found = targets(source, relation);
        if (!found) return {};
        map<string, shared_ptr<Props>> inOrder(found->begin(), found->end());
        vector<string> out;
        for (auto& [target, props] : inOrder) {
            out.push_back(target);
            for (const string& p : *props) out.back() += " " + p;
        }
        return out;
    }
};

#include <bits/stdc++.h>
using namespace std;

class ScentBook {
    struct Version {
        string author, name;
        vector<string> oils;
    };
    unordered_set<string> people;
    map<int, vector<Version>> formulas;
    unordered_map<string, int> owner;  // lower-cased name -> id of the formula that has it now
    int lastId = 0;

    static string lower(string s) {
        for (char& c : s) c = tolower((unsigned char)c);
        return s;
    }

    int append(int id, Version next) {
        auto it = owner.find(lower(next.name));
        if (it != owner.end() && it->second != id) return -1;
        vector<Version>& versions = formulas[id];
        if (!versions.empty()) owner.erase(lower(versions.back().name));
        owner[lower(next.name)] = id;
        versions.push_back(move(next));
        return versions.size();
    }

public:
    ScentBook(vector<string>& people) : people(people.begin(), people.end()) {}

    int add(string person, string name, vector<string>& oils) {
        if (!people.count(person) || append(lastId + 1, {person, name, oils}) == -1) return -1;
        return ++lastId;
    }

    int edit(string person, int id, string name, vector<string>& oils) {
        if (!people.count(person) || !formulas.count(id)) return -1;
        return append(id, {person, name, oils});
    }

    bool remove(string person, int id) {
        auto it = formulas.find(id);
        if (!people.count(person) || it == formulas.end()) return false;
        owner.erase(lower(it->second.back().name));
        formulas.erase(it);
        return true;
    }

    vector<string> show(int id, int version) {
        auto it = formulas.find(id);
        if (it == formulas.end() || version > (int)it->second.size()) return {};
        const Version& v = version ? it->second[version - 1] : it->second.back();
        vector<string> out = {v.author, v.name};
        out.insert(out.end(), v.oils.begin(), v.oils.end());
        return out;
    }

    vector<int> search(string oil) {
        oil = lower(oil);
        vector<pair<int, int>> found;  // number of oils, id
        for (auto& [id, versions] : formulas) {
            const vector<string>& oils = versions.back().oils;
            if (any_of(oils.begin(), oils.end(), [&](const string& o) { return lower(o) == oil; }))
                found.push_back({(int)oils.size(), id});
        }
        sort(found.begin(), found.end());
        vector<int> ids;
        for (auto& [count, id] : found) ids.push_back(id);
        return ids;
    }

    int restore(string person, int id, int version) {
        auto it = formulas.find(id);
        if (!people.count(person) || it == formulas.end()) return -1;
        if (version < 1 || version > (int)it->second.size()) return -1;
        Version next = it->second[version - 1];
        next.author = person;
        return append(id, next);
    }
};

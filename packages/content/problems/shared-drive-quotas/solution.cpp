#include <bits/stdc++.h>
using namespace std;

class SharedDrive {
    struct File {
        int size, owner;
    };
    struct Member {
        int free;
        bool active = true;
        set<string> names;
        optional<map<string, int>> backup;
    };
    unordered_map<string, File> files;
    vector<Member> members;

    void store(int member, const string& name, int size) {
        files[name] = {size, member};
        members[member].names.insert(name);
        members[member].free -= size;
    }

    int erase(const string& name) {
        auto it = files.find(name);
        auto [size, owner] = it->second;
        members[owner].names.erase(name);
        members[owner].free += size;
        files.erase(it);
        return size;
    }

public:
    SharedDrive(vector<int>& quotas) {
        for (int quota : quotas) {
            Member m;
            m.free = quota;
            members.push_back(m);
        }
    }

    int upload(int member, string name, int size) {
        Member& m = members[member];
        if (!m.active || files.count(name) || size > m.free) return -1;
        store(member, name, size);
        return m.free;
    }

    int remove(string name) { return files.count(name) ? erase(name) : -1; }

    vector<string> largest(string prefix, int count) {
        vector<pair<int, string>> matches;
        for (auto& [name, file] : files)
            if (name.compare(0, prefix.size(), prefix) == 0) matches.push_back({-file.size, name});
        sort(matches.begin(), matches.end());
        vector<string> names;
        for (int i = 0; i < count && i < (int)matches.size(); i++) names.push_back(matches[i].second);
        return names;
    }

    int merge(int member, int leaver) {
        Member &to = members[member], &from = members[leaver];
        if (member == leaver || !to.active || !from.active) return -1;
        for (auto& name : from.names) files[name].owner = member;
        to.names.merge(from.names);
        to.free += from.free;  // the used part comes with the files
        from.active = false;
        return to.free;
    }

    int backup(int member) {
        Member& m = members[member];
        if (!m.active) return -1;
        m.backup.emplace();
        for (auto& name : m.names) (*m.backup)[name] = files[name].size;
        return m.backup->size();
    }

    int restore(int member) {
        Member& m = members[member];
        if (!m.active || !m.backup) return -1;
        while (!m.names.empty()) erase(string(*m.names.begin()));
        int stored = 0;
        for (auto& [name, size] : *m.backup) {
            if (files.count(name)) continue;
            store(member, name, size);
            stored++;
        }
        return stored;
    }
};

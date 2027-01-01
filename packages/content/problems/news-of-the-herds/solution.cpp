#include <bits/stdc++.h>
using namespace std;

class HerdNews {
    struct Herd {
        int x = 0, y = 0;
        vector<array<int, 3>> log;  // move number, dx, dy
        vector<int> upToDate;       // followers with nothing left to read here
    };
    struct Person {
        unordered_map<int, size_t> read;  // herd -> how much of its log is read
        vector<int> fresh;                // herds that moved since the person was up to date
    };
    unordered_map<int, Herd> herds;
    unordered_map<int, Person> people;
    int moves = 0;

public:
    HerdNews() {}

    void move(int herd, int dx, int dy) {
        Herd& h = herds[herd];
        h.x += dx;
        h.y += dy;
        h.log.push_back({moves++, dx, dy});
        for (int person : h.upToDate) people[person].fresh.push_back(herd);
        h.upToDate.clear();
    }

    vector<int> follow(int person, int herd) {
        Herd& h = herds[herd];
        auto [place, isNew] = people[person].read.try_emplace(herd, 0);
        if (isNew) h.upToDate.push_back(person);
        place->second = h.log.size();
        return {h.x, h.y};
    }

    vector<vector<int>> news(int person) {
        auto it = people.find(person);
        if (it == people.end()) return {};
        vector<array<int, 4>> found;
        for (int herd : it->second.fresh) {
            Herd& h = herds[herd];
            size_t& place = it->second.read[herd];
            for (; place < h.log.size(); place++) {
                auto& [number, dx, dy] = h.log[place];
                found.push_back({number, herd, dx, dy});
            }
            h.upToDate.push_back(person);
        }
        it->second.fresh.clear();
        sort(found.begin(), found.end());
        vector<vector<int>> result;
        for (auto& f : found) result.push_back({f[1], f[2], f[3]});
        return result;
    }
};

#include <bits/stdc++.h>
using namespace std;

class LaneKeeper {
    struct Place {
        int lane;  // index into lanes
        list<int>::iterator at;
    };
    vector<int> lanes;  // sorted, so a smaller index is a smaller number
    vector<list<int>> swimmers;
    unordered_map<int, Place> places;
    map<size_t, set<int>> byLoad;  // load -> lanes

    void changeLoad(int lane, size_t before) {
        auto group = byLoad.find(before);
        group->second.erase(lane);
        if (group->second.empty()) byLoad.erase(group);
        byLoad[swimmers[lane].size()].insert(lane);
    }

    void add(int swimmer, int lane) {
        swimmers[lane].push_back(swimmer);
        places[swimmer] = {lane, prev(swimmers[lane].end())};
        changeLoad(lane, swimmers[lane].size() - 1);
    }

    int remove(int swimmer) {
        auto [lane, at] = places[swimmer];
        swimmers[lane].erase(at);
        places.erase(swimmer);
        changeLoad(lane, swimmers[lane].size() + 1);
        return lane;
    }

public:
    LaneKeeper(vector<int>& lanes) : lanes(lanes), swimmers(lanes.size()) {
        sort(this->lanes.begin(), this->lanes.end());
        for (size_t i = 0; i < lanes.size(); i++) byLoad[0].insert(byLoad[0].end(), i);
    }

    int enter(int swimmer) {
        if (!places.count(swimmer)) add(swimmer, *byLoad.begin()->second.begin());
        return laneOf(swimmer);
    }

    int leave(int swimmer) {
        if (!places.count(swimmer)) return -1;
        int left = remove(swimmer);
        auto& [most, fullest] = *byLoad.rbegin();
        if (most - swimmers[left].size() <= 1) return -1;
        int moved = swimmers[*fullest.begin()].back();
        remove(moved);
        add(moved, left);
        return moved;
    }

    int laneOf(int swimmer) {
        auto it = places.find(swimmer);
        return it == places.end() ? -1 : lanes[it->second.lane];
    }

    vector<int> swimmersIn(int lane) {
        auto& in = swimmers[lower_bound(lanes.begin(), lanes.end(), lane) - lanes.begin()];
        return vector<int>(in.begin(), in.end());
    }
};

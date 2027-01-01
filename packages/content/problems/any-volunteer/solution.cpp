#include <bits/stdc++.h>
using namespace std;

class Volunteers {
    vector<int> badges;             // place -> badge
    unordered_map<int, int> place;  // badge -> place

public:
    Volunteers(int n) : badges(n) {
        place.reserve(n);
        for (int i = 0; i < n; i++) badges[i] = place[i] = i;
    }

    bool raiseHand(int badge) {
        if (!place.emplace(badge, badges.size()).second) return false;
        badges.push_back(badge);
        return true;
    }

    bool lowerHand(int badge) {
        auto it = place.find(badge);
        if (it == place.end()) return false;
        int hole = it->second, last = badges.back();
        badges[hole] = last;
        place[last] = hole;
        badges.pop_back();
        place.erase(badge);  // last, so that it also works when badge == last
        return true;
    }

    int pick(int draw) { return badges[draw]; }

    vector<int> pickSeveral(vector<int>& draws) {
        vector<int> picked;
        int size = badges.size();
        for (int draw : draws) {
            picked.push_back(badges[draw]);
            swap(badges[draw], badges[--size]);
        }
        for (int i = (int)draws.size() - 1; i >= 0; i--) swap(badges[draws[i]], badges[size++]);
        return picked;
    }
};

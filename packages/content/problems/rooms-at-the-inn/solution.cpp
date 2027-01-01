#include <bits/stdc++.h>
using namespace std;

class Inn {
    vector<map<int, int>> stays;               // per room: arrive -> leave, never overlapping
    unordered_map<int, array<int, 3>> booked;  // number -> room, arrive, leave
    int made = 0;

    bool isFree(int room, int arrive, int leave) {
        auto it = stays[room].lower_bound(leave);
        return it == stays[room].begin() || prev(it)->second <= arrive;
    }

public:
    Inn(int rooms) : stays(rooms + 1) {}

    vector<int> freeRooms(int arrive, int leave) {
        vector<int> out;
        for (int room = 1; room < (int)stays.size(); room++)
            if (isFree(room, arrive, leave)) out.push_back(room);
        return out;
    }

    int book(int room, int arrive, int leave) {
        if (!isFree(room, arrive, leave)) return 0;
        stays[room][arrive] = leave;
        booked[++made] = {room, arrive, leave};
        return made;
    }

    vector<int> lookUp(int booking) {
        auto it = booked.find(booking);
        if (it == booked.end()) return {};
        return {it->second[0], it->second[1], it->second[2]};
    }

    bool cancel(int booking) {
        auto it = booked.find(booking);
        if (it == booked.end()) return false;
        stays[it->second[0]].erase(it->second[1]);
        booked.erase(it);
        return true;
    }
};

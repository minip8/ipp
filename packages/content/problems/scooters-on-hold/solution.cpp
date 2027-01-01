#include <bits/stdc++.h>
using namespace std;

class ScooterHolds {
public:
    ScooterHolds(int minutes) : minutes(minutes) {}

    bool hold(int time, int scooter) {
        release(time);
        if (until.count(scooter)) return false;
        start(time, scooter);
        return true;
    }

    bool extend(int time, int scooter) {
        release(time);
        if (!until.count(scooter)) return false;
        start(time, scooter);
        return true;
    }

    int held(int time) {
        release(time);
        return until.size();
    }

private:
    int minutes;
    unordered_map<int, int> until;  // scooter -> end of its hold
    queue<pair<int, int>> ends;     // (end, scooter), earliest first; out of date once extended

    void start(int time, int scooter) {
        until[scooter] = time + minutes;
        ends.push({time + minutes, scooter});
    }

    void release(int time) {
        while (!ends.empty() && ends.front().first <= time) {
            auto [end, scooter] = ends.front();
            ends.pop();
            auto it = until.find(scooter);
            if (it != until.end() && it->second == end) until.erase(it);
        }
    }
};

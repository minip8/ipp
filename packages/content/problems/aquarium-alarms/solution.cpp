#include <bits/stdc++.h>
using namespace std;

class AlarmDesk {
    deque<pair<int, int>> last;  // (time, tank) within 900 seconds
    vector<int> levels = {0, 0, 0};
    int hour = 0;
    array<pair<int, int>, 15> ring{};  // slot minute % 15 -> (minute, alarms)

    void enterHour(int time) {
        if (time / 3600 != hour) {
            hour = time / 3600;
            levels = {0, 0, 0};
        }
    }

public:
    AlarmDesk() {}

    void alarm(int time, int tank, int level) {
        last.push_back({time, tank});
        enterHour(time);
        levels[level - 1]++;
        int minute = time / 60;
        auto& slot = ring[minute % 15];
        if (slot.first != minute) slot = {minute, 0};
        slot.second++;
    }

    vector<int> recent(int time) {
        while (!last.empty() && last.front().first <= time - 900) last.pop_front();
        vector<int> tanks;
        for (auto& [t, tank] : last) tanks.push_back(tank);
        return tanks;
    }

    vector<int> thisHour(int time) {
        enterHour(time);
        return levels;
    }

    vector<int> busier(int time) {
        int first = time / 60 - 14;
        vector<int> count(15), wait(15), open;
        for (int i = 0; i < 15; i++) {
            int minute = first + i;
            if (minute >= 0 && ring[minute % 15].first == minute) count[i] = ring[minute % 15].second;
            while (!open.empty() && count[open.back()] < count[i]) {
                wait[open.back()] = i - open.back();
                open.pop_back();
            }
            open.push_back(i);
        }
        return wait;
    }
};

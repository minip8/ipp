#include <bits/stdc++.h>
using namespace std;

class ChargingHall {
    enum Status { ON, FAN, OFF };
    struct Bay {
        long long temp = 0;
        int power = 0, cooling = 0;
        optional<int> waiting;
        Status status = ON;
    };
    static constexpr int HOT = 90, COOL = 40, AHEAD = 10;

    vector<Bay> hall;
    int air, loss, fan, now = 0;

    void settle(int time) {
        long long seconds = time - now;
        now = time;
        for (Bay& b : hall) b.temp = max(0LL, b.temp + seconds * (b.power - b.cooling));
    }

    void switchOff() {
        for (Bay& b : hall)
            if (b.temp >= HOT) {
                b.status = OFF;
                b.power = 0;
            }
    }

    void takeRequests() {
        for (Bay& b : hall)
            if (b.waiting && (b.status != OFF || b.temp < COOL)) {
                b.power = *b.waiting;
                b.waiting.reset();
                b.status = ON;
            }
    }

    void giveOutFans() {
        for (Bay& b : hall)
            if (b.status == FAN) b.status = ON;
        long long fans = 0;
        for (bool again = true; again;) {
            again = false;
            long long free = max(0LL, air - loss * fans), total = 0;
            for (Bay& b : hall)
                if (b.status != FAN) total += b.temp;
            for (Bay& b : hall) {
                if (b.status == FAN) continue;
                b.cooling = total ? free * b.temp / total : 0;
                if (b.status == ON && b.temp + AHEAD * (b.power - b.cooling) >= HOT) {
                    b.status = FAN;
                    b.cooling = fan;
                    fans++;
                    again = true;
                }
            }
        }
    }

public:
    ChargingHall(int bays, int air, int loss, int fan) : hall(bays), air(air), loss(loss), fan(fan) {}

    void setPower(int bay, int power) { hall[bay].waiting = power; }

    vector<vector<int>> tick(int time) {
        vector<Status> before;
        for (Bay& b : hall) before.push_back(b.status);
        settle(time);
        switchOff();
        takeRequests();
        giveOutFans();
        vector<vector<int>> changed;
        for (int i = 0; i < (int)hall.size(); i++)
            if (hall[i].status != before[i]) changed.push_back({i, hall[i].status});
        return changed;
    }

    int temperature(int bay) { return hall[bay].temp; }
};

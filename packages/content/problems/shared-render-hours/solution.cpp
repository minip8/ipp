#include <bits/stdc++.h>
using namespace std;

class RenderHours {
    struct Lot { int hours, price; };
    struct Team {
        deque<Lot> lots;
        long long hours = 0, cost = 0, promised = 0;
    };
    struct Request { int id, team, hours; };

    vector<Team> teams;
    unordered_set<int> ids;
    vector<Request> requests;
    vector<pair<int, int>> returns;  // team, hours

    // Takes up to `hours` from the front.
    static vector<Lot> take(deque<Lot>& from, int hours) {
        vector<Lot> pieces;
        while (hours > 0 && !from.empty()) {
            Lot& front = from.front();
            int part = min(hours, front.hours);
            pieces.push_back({part, front.price});
            hours -= part;
            front.hours -= part;
            if (front.hours == 0) from.pop_front();
        }
        return pieces;
    }

public:
    RenderHours(int teams) : teams(teams) {}

    bool request(int id, int team, int hours) {
        if (!ids.insert(id).second) return false;
        requests.push_back({id, team, hours});
        return true;
    }

    bool giveBack(int team, int hours) {
        Team& t = teams[team];
        if (hours > t.hours - t.promised) return false;
        t.promised += hours;
        returns.push_back({team, hours});
        return true;
    }

    vector<vector<long long>> settle(int price) {
        deque<Lot> queue;
        for (auto [team, hours] : returns) {
            Team& t = teams[team];
            for (Lot lot : take(t.lots, hours)) {
                queue.push_back(lot);
                t.cost -= (long long)lot.hours * lot.price;
            }
            t.hours -= hours;
            t.promised -= hours;
        }
        vector<vector<long long>> report;
        for (auto [id, team, hours] : requests) {
            Team& t = teams[team];
            vector<Lot> pieces = take(queue, hours);
            int missing = hours;
            for (Lot lot : pieces) missing -= lot.hours;
            if (missing > 0) pieces.push_back({missing, price});
            long long cost = 0;
            for (Lot lot : pieces) {
                t.lots.push_back(lot);
                cost += (long long)lot.hours * lot.price;
            }
            t.hours += hours;
            t.cost += cost;
            report.push_back({id, cost});
        }
        returns.clear();
        requests.clear();
        return report;
    }

    vector<vector<int>> lots(int team) {
        vector<vector<int>> out;
        for (Lot lot : teams[team].lots) out.push_back({lot.hours, lot.price});
        return out;
    }

    int average(int team) {
        Team& t = teams[team];
        return t.hours ? t.cost / t.hours : 0;
    }
};

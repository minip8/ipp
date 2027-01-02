#include <bits/stdc++.h>
using namespace std;

// A wagon goes to a load.
struct Move {
    int wagon;
    int load;
};

struct Change {
    int gain;
    vector<Move> moves;
};

// Which wagon carries which load. It starts empty and grows by one load at a time.
class Plan {
    const vector<vector<int>>& wagons;
    const vector<vector<int>>& loads;
    vector<int> wagonOf;  // by load; -1 if it is not carried

public:
    Plan(const vector<vector<int>>& wagons, const vector<vector<int>>& loads)
        : wagons(wagons), loads(loads), wagonOf(loads.size(), -1) {}

    // What this pair earns, or nothing if the load cannot go in the wagon.
    optional<int> profit(int wagon, int load) const {
        int rent = wagons[wagon][0], room = wagons[wagon][1], leaves = wagons[wagon][2];
        int price = loads[load][0], size = loads[load][1], latest = loads[load][2];
        if (size > room || leaves > latest) return nullopt;
        return price - rent;
    }

    // The best way to carry one more load with one more wagon, or nothing if there is none.
    // To make room, wagons that are in use may move on to other loads.
    optional<Change> bestChange() const {
        const int n = (int)loads.size();
        vector<optional<Change>> changes(n);  // the best change whose last move is to this load

        for (int wagon = 0; wagon < (int)wagons.size(); ++wagon) {
            if (count(wagonOf.begin(), wagonOf.end(), wagon)) continue;
            for (int load = 0; load < n; ++load) {
                optional<int> value = profit(wagon, load);
                if (value && (!changes[load] || *value > changes[load]->gain)) {
                    changes[load] = Change{*value, {{wagon, load}}};
                }
            }
        }

        for (int round = 0; round < n; ++round) {
            bool better = false;
            for (int load = 0; load < n; ++load) {
                int wagon = wagonOf[load];
                if (wagon < 0 || !changes[load]) continue;
                // The load gets another wagon, so its present one is free for some other load.
                for (int other = 0; other < n; ++other) {
                    optional<int> value = profit(wagon, other);
                    if (!value) continue;
                    *value += changes[load]->gain - *profit(wagon, load);
                    if (!changes[other] || *value > changes[other]->gain) {
                        vector<Move> moves = changes[load]->moves;
                        moves.push_back({wagon, other});
                        changes[other] = Change{*value, moves};
                        better = true;
                    }
                }
            }
            if (!better) break;
        }

        optional<Change> best;
        for (int load = 0; load < n; ++load) {
            if (wagonOf[load] >= 0 || !changes[load]) continue;
            if (!best || changes[load]->gain > best->gain) best = changes[load];
        }
        return best;
    }

    void apply(const vector<Move>& moves) {
        for (const Move& move : moves) wagonOf[move.load] = move.wagon;
    }

    int total() const {
        int sum = 0;
        for (int load = 0; load < (int)loads.size(); ++load) {
            if (wagonOf[load] >= 0) sum += *profit(wagonOf[load], load);
        }
        return sum;
    }
};

class Solution {
public:
    int bestProfit(vector<vector<int>>& wagons, vector<vector<int>>& loads) {
        Plan plan(wagons, loads);
        while (true) {
            optional<Change> change = plan.bestChange();
            if (!change || change->gain <= 0) break;
            plan.apply(change->moves);
        }
        return plan.total();
    }
};

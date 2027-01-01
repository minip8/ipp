#include <bits/stdc++.h>
using namespace std;

class BoxShop {
    struct Offer { int price, every; };
    using Due = tuple<long long, int, int, int>;  // day, house, box, subscription id

    long long today = 0;
    int lastId = 0;
    unordered_map<int, Offer> offers;
    map<pair<int, int>, int> active;  // (house, box) -> id of the current subscription
    unordered_map<int, long long> totals;
    priority_queue<Due, vector<Due>, greater<Due>> due;

    int charge(long long day, int house, int box, int id) {
        Offer& o = offers[box];
        totals[house] += o.price;
        due.push({day + o.every, house, box, id});
        return o.price;
    }

public:
    BoxShop() {}

    bool offer(int box, int price, int every) {
        bool isNew = !offers.count(box);
        offers[box] = {price, every};
        return isNew;
    }

    bool subscribe(int house, int box) {
        if (!offers.count(box) || active.count({house, box})) return false;
        active[{house, box}] = ++lastId;
        charge(today, house, box, lastId);
        return true;
    }

    bool cancel(int house, int box) { return active.erase({house, box}) > 0; }

    vector<vector<int>> advance(int days) {
        today += days;
        vector<vector<int>> rows;
        while (!due.empty() && get<0>(due.top()) <= today) {
            auto [day, house, box, id] = due.top();
            due.pop();
            auto it = active.find({house, box});
            if (it == active.end() || it->second != id) continue;  // cancelled
            rows.push_back({(int)day, house, box, charge(day, house, box, id)});
        }
        return rows;
    }

    long long total(int house) {
        auto it = totals.find(house);
        return it == totals.end() ? 0 : it->second;
    }
};

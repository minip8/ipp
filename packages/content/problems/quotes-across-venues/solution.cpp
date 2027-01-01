#include <bits/stdc++.h>
using namespace std;

class QuoteBoard {
    // Bid prices are stored negated, so that the best price is the smallest on both sides.
    struct Side {
        int sign;
        vector<map<int, int>> totals;  // per venue: price -> quantity, never zero
        set<pair<int, int>> levels;    // (price, venue) of every level on offer
    };
    Side bids, asks;

public:
    QuoteBoard(int venues)
        : bids{-1, vector<map<int, int>>(venues), {}}, asks{1, vector<map<int, int>>(venues), {}} {}

    void add(int venue, string side, int price, int quantity) {
        Side& s = side == "bid" ? bids : asks;
        price *= s.sign;
        int& total = s.totals[venue][price];
        if (total == 0) s.levels.insert({price, venue});
        total += quantity;
        if (total == 0) {
            s.totals[venue].erase(price);
            s.levels.erase({price, venue});
        }
    }

    vector<int> bestAt(int venue) {
        vector<int> answer;
        for (Side* s : {&bids, &asks}) {
            auto& totals = s->totals[venue];
            if (totals.empty()) {
                answer.insert(answer.end(), {0, -1});
            } else {
                answer.insert(answer.end(), {totals.begin()->first * s->sign, totals.begin()->second});
            }
        }
        return answer;
    }

    vector<int> bestOverall() {
        vector<int> answer;
        for (Side* s : {&bids, &asks}) {
            if (s->levels.empty()) {
                answer.insert(answer.end(), {0, -1});
            } else {
                answer.insert(answer.end(), {s->levels.begin()->first * s->sign, s->levels.begin()->second});
            }
        }
        return answer;
    }
};

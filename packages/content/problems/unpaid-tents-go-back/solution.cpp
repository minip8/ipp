#include <bits/stdc++.h>
using namespace std;

class TentSale {
    enum Status { None, Waiting, Reserved, Paid };
    struct Entry {
        long long end;
        int buyer, ticket;
    };
    struct State {
        Status status = None;
        int ticket = 0;  // queue entries with another ticket are out of date
    };

    int stock, patience, payTime, tickets = 0;
    deque<Entry> line, reservations;
    unordered_map<int, State> state;

    void enter(int buyer, Status status, deque<Entry>& queue, long long end) {
        state[buyer] = {status, ++tickets};
        queue.push_back({end, buyer, tickets});
    }

    bool current(const Entry& e) {
        auto it = state.find(e.buyer);
        return it != state.end() && it->second.ticket == e.ticket;
    }

    // A tent goes back at this time.
    void giveOut(long long time) {
        while (!line.empty()) {
            const Entry first = line.front();
            line.pop_front();
            if (!current(first)) continue;
            if (first.end >= time) {
                enter(first.buyer, Reserved, reservations, time + payTime);
                return;
            }
            state.erase(first.buyer);
        }
        ++stock;
    }

    void advance(int now) {
        while (!reservations.empty() && reservations.front().end <= now) {
            const Entry first = reservations.front();
            reservations.pop_front();
            if (!current(first)) continue;
            state.erase(first.buyer);
            giveOut(first.end);
        }
        while (!line.empty() && line.front().end <= now) {
            if (current(line.front())) state.erase(line.front().buyer);
            line.pop_front();
        }
    }

    Status statusAt(int time, int buyer) {
        advance(time);
        auto it = state.find(buyer);
        return it == state.end() ? None : it->second.status;
    }

public:
    TentSale(int stock, int patience, int payTime) : stock(stock), patience(patience), payTime(payTime) {}

    bool join(int time, int buyer) {
        if (statusAt(time, buyer) != None) return false;
        if (stock > 0) {
            --stock;
            enter(buyer, Reserved, reservations, 0LL + time + payTime);
        } else {
            enter(buyer, Waiting, line, 0LL + time + patience);
        }
        return true;
    }

    bool pay(int time, int buyer) {
        if (statusAt(time, buyer) != Reserved) return false;
        state[buyer] = {Paid, 0};
        return true;
    }

    bool leave(int time, int buyer) {
        const Status status = statusAt(time, buyer);
        if (status != Waiting && status != Reserved) return false;
        state.erase(buyer);
        if (status == Reserved) giveOut(time);
        return true;
    }

    string status(int time, int buyer) {
        static const char* const names[] = {"none", "waiting", "reserved", "paid"};
        return names[statusAt(time, buyer)];
    }

    int inStock(int time) {
        advance(time);
        return stock;
    }
};

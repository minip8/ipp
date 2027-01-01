#include <bits/stdc++.h>
using namespace std;

class DockLock {
    enum State { EMPTY, LOCKING, LOCKED, UNLOCKING, RELEASED, FAULT };
    struct Timeout {
        int delay;  // 0: the state has no timeout
        State next;
    };

    static const char* name(State s) {
        static const char* names[] = {"EMPTY", "LOCKING", "LOCKED", "UNLOCKING", "RELEASED", "FAULT"};
        return names[s];
    }

    static optional<State> next(State s, const string& event) {
        static const map<pair<State, string>, State> table = {
            {{EMPTY, "insert"}, LOCKING},      {{LOCKING, "bolt_in"}, LOCKED},
            {{LOCKING, "remove"}, EMPTY},      {{LOCKED, "unlock"}, UNLOCKING},
            {{LOCKED, "remove"}, FAULT},       {{UNLOCKING, "bolt_out"}, RELEASED},
            {{UNLOCKING, "remove"}, FAULT},    {{RELEASED, "remove"}, EMPTY},
            {{FAULT, "reset"}, EMPTY},
        };
        if (event == "tamper" && s != FAULT) return FAULT;
        auto it = table.find({s, event});
        if (it == table.end()) return nullopt;
        return it->second;
    }

    array<Timeout, 6> timeouts{};
    State current = EMPTY;
    int entered = 0;
    vector<string> changes;

    void enter(State s, int time) {
        current = s;
        entered = time;
        changes.push_back(to_string(time) + " " + name(s));
    }

    void advance(int time) {
        while (timeouts[current].delay && time - entered >= timeouts[current].delay)
            enter(timeouts[current].next, entered + timeouts[current].delay);
    }

public:
    DockLock(int move, int grace) {
        timeouts[LOCKING] = {move, UNLOCKING};
        timeouts[UNLOCKING] = {move, FAULT};
        timeouts[RELEASED] = {grace, LOCKING};
    }

    bool handle(int time, string event) {
        advance(time);
        auto to = next(current, event);
        if (!to) return false;
        enter(*to, time);
        return true;
    }

    string state(int time) {
        advance(time);
        return name(current);
    }

    vector<string> history() { return changes; }
};

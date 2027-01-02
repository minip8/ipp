#include <bits/stdc++.h>
using namespace std;

// Stands in front of a service and stops the calls while it fails.
class Breaker {
    const int failLimit, coolDown, trials;
    const function<int()> clock;
    mutex lock;
    string mode = "closed";
    int round = 0;  // goes up whenever the mode changes
    int failures = 0;
    int openedAt = 0;
    int started = 0;  // trial calls let through
    int passed = 0;   // trial calls that succeeded

public:
    Breaker(int failLimit, int coolDown, int trials, function<int()> clock)
        : failLimit(failLimit), coolDown(coolDown), trials(trials), clock(clock) {}

    string call(const function<bool()>& task) {
        optional<int> myRound;
        {
            lock_guard<mutex> guard(lock);
            myRound = enter();
        }
        if (!myRound) return "refused";
        bool ok = false;
        try {
            ok = task();
        } catch (...) {
            lock_guard<mutex> guard(lock);
            leave(*myRound, false);
            throw;
        }
        lock_guard<mutex> guard(lock);
        leave(*myRound, ok);
        return ok ? "done" : "failed";
    }

    string state() {
        lock_guard<mutex> guard(lock);
        refresh();
        return mode;
    }

private:
    // Returns the round in which the call was let through, or nothing.
    optional<int> enter() {
        refresh();
        if (mode == "open") return nullopt;
        if (mode == "trial") {
            if (started >= trials) return nullopt;
            started += 1;
        }
        return round;
    }

    void leave(int myRound, bool ok) {
        if (myRound != round) return;  // the mode has changed since: an old result
        if (mode == "closed") {
            if (ok) {
                failures = 0;
            } else {
                failures += 1;
                if (failures >= failLimit) open();
            }
        } else if (ok) {
            passed += 1;
            if (passed == trials) switchTo("closed");
        } else {
            open();
        }
    }

    // Changes from open to trial when the time has come.
    void refresh() {
        if (mode == "open" && clock() >= openedAt + coolDown) switchTo("trial");
    }

    void open() {
        openedAt = clock();
        switchTo("open");
    }

    void switchTo(const string& newMode) {
        mode = newMode;
        round += 1;
        failures = 0;
        started = 0;
        passed = 0;
    }
};

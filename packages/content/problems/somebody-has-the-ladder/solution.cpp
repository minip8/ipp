#include <bits/stdc++.h>
using namespace std;

const int LOAN_DAYS = 7;
const int LATE_FEE = 50;
const int MAX_FEE = 300;

struct Member {
    int number;
    bool supporter;
    int loanCount = 0;

    int loanLimit() const {
        if (supporter == true) return 4;
        return 2;
    }

    int pickupDays() const { return supporter ? 5 : 2; }

    bool mayBorrow() const { return !(loanCount >= loanLimit()); }
};

// Day 1 is a Monday. The library is closed on Sundays.
struct Calendar {
    int today = 1;

    bool isClosed(int day) const { return (day - 1) % 7 == 6; }

    void advance() { today += 1; }
};

// One copy that lies on the shelf for a member.
struct Hold {
    int member;
    int tool;
    int lastDay;
};

// The holds, in the order in which they were put on the shelf.
class HoldShelf {
    deque<Hold> holds;

public:
    void put(const Hold& hold) { holds.push_back(hold); }

    bool has(int member, int tool) const {
        bool found = false;
        for (const Hold& h : holds) {
            if (h.member == member && h.tool == tool) found = true;
        }
        return found;
    }

    void remove(int member, int tool) {
        for (int i = (int)holds.size() - 1; i >= 0; --i) {
            if (holds[i].member == member && holds[i].tool == tool) holds.erase(holds.begin() + i);
        }
    }

    vector<Hold> removeExpired(int today) {
        vector<Hold> expired;
        deque<Hold> kept;
        for (const Hold& h : holds) {
            if (h.lastDay < today) {
                expired.push_back(h);
            } else {
                kept.push_back(h);
            }
        }
        holds = kept;
        return expired;
    }

    int count(int tool) const {
        int total = 0;
        for (const Hold& h : holds) total += h.tool == tool ? 1 : 0;
        return total;
    }
};

// Members who wait for one tool. The one who has waited longest is at the end.
class WaitingList {
    vector<int> members;

public:
    void join(int member) { members.insert(members.begin(), member); }

    void leave(int member) {
        for (int i = (int)members.size() - 1; i >= 0; --i) {
            if (members[i] == member) members.erase(members.begin() + i);
        }
    }

    int next() {
        int member = members.back();
        members.pop_back();
        return member;
    }

    // 1 for the member who is next, 0 for one who does not wait.
    int position(int member) const {
        auto it = find(members.begin(), members.end(), member);
        return (int)(members.end() - it);
    }

    int size() const { return (int)members.size(); }
};

class LoanBook {
    const Calendar& calendar;
    map<pair<int, int>, int> due;

public:
    explicit LoanBook(const Calendar& calendar) : calendar(calendar) {}

    bool has(int member, int tool) const { return due.count({member, tool}) > 0; }

    void open(int member, int tool) { due[{member, tool}] = calendar.today + LOAN_DAYS; }

    // Ends the loan and returns the fee.
    int close(int member, int tool) {
        int day = due.at({member, tool});
        due.erase({member, tool});
        int fee = 0;
        while (day < calendar.today) {
            day += 1;
            if (calendar.isClosed(day)) continue;
            fee = min(fee + LATE_FEE, MAX_FEE);
        }
        return fee;
    }

    int count(int tool) const {
        int total = 0;
        for (const auto& [key, day] : due) total += key.second == tool ? 1 : 0;
        return total;
    }
};

class ToolLibrary {
    Calendar calendar;
    vector<Member> members;
    vector<int> freeCopies;
    vector<WaitingList> waiting;
    HoldShelf shelf;
    LoanBook loans;

public:
    ToolLibrary(vector<int>& copies, vector<bool>& supporter)
        : freeCopies(copies), waiting(copies.size()), loans(calendar) {
        for (size_t i = 0; i < supporter.size(); ++i) members.push_back({(int)i, supporter[i]});
    }

    string request(int member, int tool) {
        if (loans.has(member, tool) || shelf.has(member, tool)) return "refused";
        if (waiting[tool].position(member) > 0) return "refused";
        waiting[tool].join(member);
        serve(tool);
        if (waiting[tool].position(member) == 0) return "ready";
        return "waiting";
    }

    bool collect(int member, int tool) {
        if (!shelf.has(member, tool)) return false;
        if (!members[member].mayBorrow()) return false;
        shelf.remove(member, tool);
        loans.open(member, tool);
        members[member].loanCount += 1;
        return true;
    }

    int giveBack(int member, int tool) {
        if (!loans.has(member, tool)) return -1;
        int fee = loans.close(member, tool);
        members[member].loanCount = max(0, members[member].loanCount - 1);
        release(tool);
        return fee;
    }

    bool cancel(int member, int tool) {
        if (shelf.has(member, tool)) {
            shelf.remove(member, tool);
            release(tool);
            return true;
        }
        if (waiting[tool].position(member) == 0) return false;
        waiting[tool].leave(member);
        return true;
    }

    void nextDay() {
        calendar.advance();
        for (const Hold& hold : shelf.removeExpired(calendar.today)) release(hold.tool);
    }

    int place(int member, int tool) { return waiting[tool].position(member); }

    vector<int> report(int tool) {
        int onShelf = shelf.count(tool);
        return {freeCopies[tool], onShelf, loans.count(tool), waiting[tool].size()};
    }

private:
    void release(int tool) {
        freeCopies[tool] += 1;
        serve(tool);
    }

    // Puts free copies on the shelf for the members who wait.
    void serve(int tool) {
        while (freeCopies[tool] > 0 && waiting[tool].size() > 0) {
            int member = waiting[tool].next();
            int lastDay = calendar.today + members[member].pickupDays();
            shelf.put({member, tool, lastDay});
            freeCopies[tool] -= 1;
        }
    }
};

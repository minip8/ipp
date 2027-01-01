#include <bits/stdc++.h>
using namespace std;

class CreditBook {
    struct Account {
        long long balance = 0, activity = 0;
        vector<pair<int, long long>> changes;  // (time, amount), in order of time
    };
    struct Offer {
        int sender, receiver, amount;
        long long expires;
        bool pending = true;
    };

    int hold;
    unordered_map<int, Account> accounts;
    unordered_set<int> used;  // every id ever opened
    vector<Offer> offers;     // offer number n is at n - 1
    size_t settled = 0;       // the offers before this one have expired

    void change(int time, int id, long long amount) {
        Account& account = accounts.at(id);
        account.balance += amount;
        account.changes.push_back({time, amount});
    }

    // Gives back every offer that expired up to `time`, dated at its expiry. The hold is the same
    // for all offers, so they expire in the order of their numbers.
    void settle(int time) {
        for (; settled < offers.size() && offers[settled].expires <= time; settled++) {
            Offer& o = offers[settled];
            if (!o.pending) continue;
            o.pending = false;
            change((int)o.expires, o.sender, o.amount);
        }
    }

public:
    CreditBook(int hold) : hold(hold) {}

    bool open(int time, int id) {
        settle(time);
        if (!used.insert(id).second) return false;
        accounts[id];
        return true;
    }

    long long deposit(int time, int id, int amount) {
        settle(time);
        if (!accounts.count(id)) return -1;
        change(time, id, amount);
        accounts[id].activity += amount;
        return accounts[id].balance;
    }

    vector<int> mostActive(int time, int k) {
        settle(time);
        vector<pair<long long, int>> order;
        for (auto& [id, account] : accounts) order.push_back({-account.activity, id});
        sort(order.begin(), order.end());
        vector<int> ids;
        for (size_t i = 0; i < order.size() && (int)i < k; i++) ids.push_back(order[i].second);
        return ids;
    }

    int offer(int time, int sender, int receiver, int amount) {
        settle(time);
        if (!accounts.count(sender) || !accounts.count(receiver) || sender == receiver) return -1;
        if (accounts[sender].balance < amount) return -1;
        change(time, sender, -(long long)amount);
        offers.push_back({sender, receiver, amount, (long long)time + hold});
        return (int)offers.size();
    }

    bool accept(int time, int id, int number) {
        settle(time);
        if (number > (int)offers.size()) return false;
        Offer& o = offers[number - 1];
        if (!o.pending || o.receiver != id) return false;
        o.pending = false;
        change(time, id, o.amount);
        accounts[o.sender].activity += o.amount;
        accounts[id].activity += o.amount;
        return true;
    }

    bool merge(int time, int keep, int gone) {
        settle(time);
        if (!accounts.count(keep) || !accounts.count(gone) || keep == gone) return false;
        Account& into = accounts[keep];
        Account& old = accounts[gone];
        into.balance += old.balance;
        into.activity += old.activity;
        vector<pair<int, long long>> both;
        std::merge(into.changes.begin(), into.changes.end(), old.changes.begin(), old.changes.end(), back_inserter(both));
        into.changes = move(both);
        for (size_t i = settled; i < offers.size(); i++) {
            if (offers[i].sender == gone) offers[i].sender = keep;
            if (offers[i].receiver == gone) offers[i].receiver = keep;
        }
        accounts.erase(gone);
        return true;
    }

    long long balanceAt(int time, int id, int at) {
        settle(time);
        if (!accounts.count(id)) return -1;
        long long balance = 0;
        for (auto& [when, amount] : accounts[id].changes) {
            if (when > at) break;
            balance += amount;
        }
        return balance;
    }
};

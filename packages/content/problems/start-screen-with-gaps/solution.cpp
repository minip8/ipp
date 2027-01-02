#include <bits/stdc++.h>
using namespace std;

// Given: the tests use these two types, so leave them as they are.
struct Reply {
    int ticket;
    int status;
    map<string, string> fields;
};

class Net {
public:
    virtual ~Net() = default;
    virtual int now() = 0;
    virtual int send(const string& service, const string& key) = 0;
    virtual optional<Reply> receive(int until) = 0;
};

class Solution {
    static constexpr int TRIES = 3;
    static constexpr int LIMIT = 200;  // ms for each try

    struct Try {
        string service;
        int attempt, deadline;
    };
    struct Result {
        int status = 0;  // 0: the lookup has failed
        map<string, string> fields;
    };

    // Asks all these services (service -> key) at the same time.
    static map<string, Result> lookUp(Net& net, const map<string, string>& keys) {
        map<string, Result> results;
        map<int, Try> running;  // by ticket
        const auto send = [&](const string& service, int attempt) {
            const int ticket = net.send(service, keys.at(service));
            running[ticket] = {service, attempt, net.now() + LIMIT};
        };
        const auto failed = [&](const Try& t) {
            if (t.attempt < TRIES) send(t.service, t.attempt + 1);
            else results[t.service] = {};
        };
        for (const auto& [service, key] : keys) send(service, 1);
        while (!running.empty()) {
            int until = INT_MAX;
            for (const auto& [ticket, t] : running) until = min(until, t.deadline);
            const optional<Reply> reply = net.receive(until);
            if (!reply) {
                vector<Try> late;
                erase_if(running, [&](const auto& entry) {
                    if (entry.second.deadline > net.now()) return false;
                    late.push_back(entry.second);
                    return true;
                });
                for (const Try& t : late) failed(t);
                continue;
            }
            const auto it = running.find(reply->ticket);
            if (it == running.end()) continue;  // the reply to a try that was given up
            const Try t = it->second;
            running.erase(it);
            if (reply->status == 200 || reply->status == 404) results[t.service] = {reply->status, reply->fields};
            else failed(t);
        }
        return results;
    }

    static string show(const Result& result, const string& field) {
        if (result.status == 200) return result.fields.at(field);
        return result.status == 404 ? "none" : "unavailable";
    }

public:
    map<string, string> startScreen(const string& login, Net& net) {
        const Result member = lookUp(net, {{"member", login}})["member"];
        if (member.status != 200)
            return {{"error", member.status == 404 ? "unknown member" : "try again later"}};
        const string id = member.fields.at("id");
        auto found = lookUp(net, {{"card", id}, {"pool", id}});
        return {{"name", member.fields.at("name")},
                {"card", show(found["card"], "last4")},
                {"pool", show(found["pool"], "title")}};
    }
};

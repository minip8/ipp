#include <bits/stdc++.h>
using namespace std;

class SupportDesk {
    struct Node {
        string kind;
        int value;
        map<string, string> next;  // outcome -> name
    };
    string start;
    unordered_map<string, Node> chart;
    unordered_map<int, vector<string>> refunded;  // order -> the answer given

    static const vector<string>* outcomes(const string& kind) {
        static const unordered_map<string, vector<string>> table = {
            {"status", {"cooking", "driving", "delivered"}},
            {"late", {"yes", "no"}},
            {"total", {"yes", "no"}},
            {"refund", {}},
            {"escalate", {}},
            {"close", {}},
        };
        auto it = table.find(kind);
        return it == table.end() ? nullptr : &it->second;
    }

public:
    SupportDesk() {}

    string load(vector<vector<string>>& nodes, vector<vector<string>>& edges) {
        unordered_map<string, Node> fresh;
        for (auto& n : nodes) {
            if (!outcomes(n[1])) return "unknown kind";
            fresh[n[0]] = {n[1], n[2].empty() ? 0 : stoi(n[2]), {}};
        }
        unordered_map<string, int> incoming;
        for (auto& e : edges) {
            auto from = fresh.find(e[0]);
            if (from == fresh.end() || !fresh.count(e[2])) return "bad edge";
            auto& allowed = *outcomes(from->second.kind);
            if (find(allowed.begin(), allowed.end(), e[1]) == allowed.end()) return "bad edge";
            if (!from->second.next.emplace(e[1], e[2]).second) return "bad edge";
            incoming[e[2]]++;
        }
        vector<string> free;
        for (auto& [name, node] : fresh) {
            if (node.next.size() < outcomes(node.kind)->size()) return "missing branch";
            if (!incoming.count(name)) free.push_back(name);
        }
        size_t removed = 0;
        while (!free.empty()) {
            string name = free.back();
            free.pop_back();
            removed++;
            for (auto& [outcome, target] : fresh[name].next)
                if (--incoming[target] == 0) free.push_back(target);
        }
        if (removed < fresh.size()) return "cycle";
        chart = std::move(fresh);
        start = nodes[0][0];
        return "ok";
    }

    vector<string> handle(int order, string status, int late, int total) {
        auto before = refunded.find(order);
        if (before != refunded.end()) return before->second;
        vector<string> trace;
        string name = start;
        while (true) {
            trace.push_back(name);
            Node& node = chart.at(name);
            string outcome;
            if (node.kind == "status") {
                outcome = status;
            } else if (node.kind == "late") {
                outcome = late >= node.value ? "yes" : "no";
            } else if (node.kind == "total") {
                outcome = total >= node.value ? "yes" : "no";
            } else if (node.kind == "refund") {
                trace.push_back("refund " + to_string((long long)total * node.value / 100));
                return refunded[order] = trace;
            } else {
                trace.push_back(node.kind);
                return trace;
            }
            name = node.next.at(outcome);
        }
    }
};

#include <bits/stdc++.h>
using namespace std;

class LogServer {
    static constexpr int WINDOW = 3600;
    int m;
    deque<pair<int, int>> recent;  // (timestamp, id) of the logs in the last hour

public:
    LogServer(int m) : m(m) {}

    void recordLog(int logId, int timestamp) {
        recent.push_back({timestamp, logId});
        while (recent.front().first <= (long long)timestamp - WINDOW) recent.pop_front();
    }

    vector<int> getLogs() {
        size_t k = min((size_t)m, recent.size());
        vector<int> out;
        for (size_t i = recent.size() - k; i < recent.size(); i++) out.push_back(recent[i].second);
        return out;
    }

    int getLogCount() { return (int)recent.size(); }
};

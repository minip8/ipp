#include <bits/stdc++.h>
using namespace std;

// Given: the tests use these types, so leave them as they are.
struct Delivery {
    int time;
    int id;
    vector<pair<string, int>> items;
};

struct Reply {
    int status;
    int retryAfter;
    vector<Delivery> deliveries;
    bool last;
};

class Source {
public:
    virtual ~Source() = default;
    virtual long long now() = 0;
    virtual void sleep(long long ms) = 0;
    virtual Reply get(int page) = 0;
};

class Solution {
    static constexpr int TRIES = 5;
    static constexpr int FIRST_WAIT = 200;

    // The page, or nothing if it has to be given up. `sent` has the times of the latest requests.
    static optional<Reply> getPage(int page, int perSecond, deque<long long>& sent, Source& source) {
        for (int attempt = 0; attempt < TRIES; ++attempt) {
            if (static_cast<int>(sent.size()) == perSecond) {
                source.sleep(max(0LL, sent.front() + 1000 - source.now()));
                sent.pop_front();
            }
            sent.push_back(source.now());
            Reply reply = source.get(page);
            if (reply.status == 200) return reply;
            if (reply.status != 429 && (reply.status < 500 || reply.status > 599)) return nullopt;
            if (attempt + 1 < TRIES) source.sleep(max(FIRST_WAIT << attempt, reply.retryAfter));
        }
        return nullopt;
    }

public:
    vector<string> fetchRows(int perSecond, Source& source) {
        deque<long long> sent;
        map<pair<int, int>, vector<pair<string, int>>> deliveries;  // by time and id; one can be on two pages
        for (int page = 1;; ++page) {
            optional<Reply> reply = getPage(page, perSecond, sent, source);
            if (!reply) return {"failed on page " + to_string(page)};
            for (Delivery& d : reply->deliveries) deliveries[{d.time, d.id}] = move(d.items);
            if (reply->last) break;
        }
        vector<string> rows;
        for (const auto& [key, items] : deliveries)
            for (const auto& [plant, count] : items)
                rows.push_back(to_string(key.first) + "," + to_string(key.second) + "," + plant + "," + to_string(count));
        return rows;
    }
};

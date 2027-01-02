#include <bits/stdc++.h>
using namespace std;

struct Reading {
    int value;
};
using ReadingPtr = shared_ptr<const Reading>;

class Solution {
    static constexpr long long kNone = -(1LL << 40);

    struct Wire {
        deque<ReadingPtr> window;  // readings that may still be in a pair
        long long last = kNone;
        bool ended = false;
    };

public:
    void pairUp(const function<ReadingPtr()>& first, const function<ReadingPtr()>& second, int limit,
                const function<void(int, int)>& emit) {
        mutex m;
        condition_variable moved;
        Wire wires[2];

        auto listen = [&](int side) {
            const function<ReadingPtr()>& next = side == 0 ? first : second;
            Wire& mine = wires[side];
            Wire& other = wires[1 - side];
            unique_lock<mutex> lock(m);
            while (true) {
                // If the last value is `limit` or more ahead of the other wire, the next one has no partner yet.
                auto wanted = [&] { return mine.last == kNone || mine.last < other.last + limit; };
                moved.wait(lock, [&] { return wanted() || other.ended; });
                if (!wanted()) break;
                lock.unlock();
                const ReadingPtr r = next();
                lock.lock();
                if (!r) break;

                const long long v = mine.last = r->value;
                while (!other.window.empty() && other.window.front()->value <= v - limit) other.window.pop_front();
                for (const ReadingPtr& o : other.window) {
                    if (o->value >= v + limit) break;
                    side == 0 ? emit(r->value, o->value) : emit(o->value, r->value);
                }
                if (!other.ended && other.last + 1 < v + limit) mine.window.push_back(r);
                moved.notify_one();
            }
            mine.ended = true;
            moved.notify_one();
        };

        thread helper(listen, 1);
        listen(0);
        helper.join();
    }
};

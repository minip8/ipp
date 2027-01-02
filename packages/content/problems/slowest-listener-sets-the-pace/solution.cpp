#include <bits/stdc++.h>
using namespace std;

template <class T>
class BroadcastRing {
    static constexpr uint64_t kGone = UINT64_MAX;

    struct alignas(64) Counter {
        atomic<uint64_t> value{0};
    };

    const uint64_t capacity;
    vector<T> slots;
    vector<Counter> read;  // items read so far, each written by its listener only
    Counter published;     // written by the publisher only
    alignas(64) uint64_t slowest = 0;  // the publisher's last look at the listeners

public:
    BroadcastRing(int capacity, int readers)
        : capacity(static_cast<uint64_t>(capacity)), slots(static_cast<size_t>(capacity)), read(static_cast<size_t>(readers)) {}

    bool tryPublish(const T& item) {
        const uint64_t next = published.value.load(memory_order_relaxed);
        if (next - slowest == capacity) {
            slowest = next;
            for (const Counter& c : read) slowest = min(slowest, c.value.load(memory_order_acquire));
            if (next - slowest == capacity) return false;
        }
        slots[next % capacity] = item;
        published.value.store(next + 1, memory_order_release);
        return true;
    }

    optional<T> tryRead(int reader) {
        atomic<uint64_t>& mine = read[static_cast<size_t>(reader)].value;
        const uint64_t next = mine.load(memory_order_relaxed);
        if (next == kGone || next == published.value.load(memory_order_acquire)) return nullopt;
        optional<T> item = slots[next % capacity];
        mine.store(next + 1, memory_order_release);
        return item;
    }

    int waiting(int reader) {
        const uint64_t next = read[static_cast<size_t>(reader)].value.load(memory_order_relaxed);
        return next == kGone ? 0 : static_cast<int>(published.value.load(memory_order_acquire) - next);
    }

    void leave(int reader) { read[static_cast<size_t>(reader)].value.store(kGone, memory_order_release); }
};

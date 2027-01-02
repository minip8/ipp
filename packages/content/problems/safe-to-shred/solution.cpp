#include <bits/stdc++.h>
using namespace std;

class Shredder {
    static constexpr uint64_t kOut = UINT64_MAX;

    struct alignas(64) Slot {
        atomic<uint64_t> since{kOut};  // the epoch in which the present walk began
    };

    atomic<uint64_t> epoch{0};
    vector<Slot> slots;
    function<void(int)> shred;
    deque<pair<uint64_t, int>> retired;  // (epoch, page), used by the writer only

public:
    Shredder(int readers, function<void(int)> shred) : slots(static_cast<size_t>(readers)), shred(move(shred)) {}

    void enter(int reader) {
        slots[static_cast<size_t>(reader)].since.store(epoch.load());
        // The slot must be visible before the reader follows any pointer. Pairs with the fence in collect().
        atomic_thread_fence(memory_order_seq_cst);
    }

    void leave(int reader) { slots[static_cast<size_t>(reader)].since.store(kOut, memory_order_release); }

    void retire(int page) {
        // Walks that begin from now on have a larger number than this page.
        retired.emplace_back(epoch.fetch_add(1), page);
    }

    void collect() {
        atomic_thread_fence(memory_order_seq_cst);
        uint64_t oldest = kOut;
        for (const Slot& s : slots) oldest = min(oldest, s.since.load());
        while (!retired.empty() && retired.front().first < oldest) {
            shred(retired.front().second);
            retired.pop_front();
        }
    }
};

// interview++ test harness for "slowest-listener-sets-the-pace". Appended after the candidate's code in judged runs.
// Calls the candidate's ring, also from real threads, and returns what the listeners got.
#include <atomic>
#include <chrono>
#include <memory>
#include <optional>
#include <thread>
#include <vector>

// Two halves with a pause between them, so that reading a slot while it is being written shows.
struct IppItem {
    int left = -1, right = -1;
    IppItem() = default;
    explicit IppItem(int v) : left(v), right(v) {}
    IppItem(const IppItem& o) : left(o.left) {
        pause();
        right = o.right;
    }
    IppItem& operator=(const IppItem& o) {
        left = o.left;
        pause();
        right = o.right;
        return *this;
    }
    void pause() const {
        // Not too often: on a busy machine each yield can cost a whole time slice.
        if (left % 3 == 0 && (left < 150 || left % 64 == 0)) std::this_thread::yield();
    }
    int value() const { return left == right ? left : -2; }
};

class RingCheck {
    // Sleeps instead of yielding, so that on a busy machine the threads that have work get the processor.
    static void rest() {
#ifdef _WIN32
        std::this_thread::yield();  // the shortest sleep takes milliseconds there
#else
        std::this_thread::sleep_for(std::chrono::microseconds(20));
#endif
    }

    int capacity_, readers_;
    std::unique_ptr<::BroadcastRing<IppItem>> ring_;

public:
    RingCheck(int capacity, int readers)
        : capacity_(capacity), readers_(readers), ring_(std::make_unique<::BroadcastRing<IppItem>>(capacity, readers)) {}

    bool publish(int item) { return ring_->tryPublish(IppItem(item)); }
    int read(int reader) {
        const std::optional<IppItem> got = ring_->tryRead(reader);
        return got ? got->value() : -1;
    }
    int waiting(int reader) { return ring_->waiting(reader); }
    void leave(int reader) { ring_->leave(reader); }

    std::vector<int> transfer(int items, int leaveAfter) {
        using Clock = std::chrono::steady_clock;
        ::BroadcastRing<IppItem> ring(capacity_, readers_);
        std::atomic<bool> over{false};
        std::vector<int> right(static_cast<std::size_t>(readers_), 0);
        std::vector<std::thread> threads;
        for (int r = 0; r < readers_; ++r)
            threads.emplace_back([&, r] {
                const int wanted = r == 0 && leaveAfter >= 0 ? leaveAfter : items;
                int good = 0;
                for (int got = 0; got < wanted;) {
                    const bool last = over;  // read before the ring, so that nothing published is overlooked
                    const std::optional<IppItem> item = ring.tryRead(r);
                    if (item) {
                        good += item->value() == got ? 1 : 0;
                        ++got;
                    } else if (last) {
                        break;
                    } else {
                        rest();
                    }
                }
                if (r == 0 && leaveAfter >= 0) ring.leave(r);
                right[static_cast<std::size_t>(r)] = good;
            });
        for (int i = 0; i < items; ++i) {
            // A publisher that is refused for this long will be refused for ever.
            // The tries count too, in case the whole process stood still.
            const auto end = Clock::now() + std::chrono::milliseconds(1000);
            bool in = false;
            for (int tries = 0; !(in = ring.tryPublish(IppItem(i))) && (tries < 1000 || Clock::now() < end); ++tries) rest();
            if (!in) break;
        }
        over = true;
        for (auto& t : threads) t.join();
        return right;
    }
};

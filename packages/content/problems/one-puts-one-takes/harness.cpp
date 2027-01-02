// interview++ test harness for "one-puts-one-takes". Appended after the candidate's code in judged runs.
// Calls the candidate's ring, also from two threads, with an item type that counts its objects, and returns
// what came out. Heap allocations are counted through a replaced global operator new (plain and aligned).
#include <atomic>
#include <chrono>
#include <cstddef>
#include <cstdlib>
#include <memory>
#include <new>
#include <optional>
#include <thread>
#include <utility>
#include <vector>

namespace ipp_harness_spsc {
// volatile: the optimiser may otherwise assume that operator new leaves globals untouched.
struct Counter {
    volatile bool on = false;  // true while a single thread runs the candidate's tryPush or tryPop
    volatile int news = 0;
};
inline Counter& counter() {
    static Counter c;
    return c;
}
inline void* take(std::size_t n, std::size_t align) {
    if (counter().on) counter().news = counter().news + 1;
    void* p = nullptr;
    if (align <= alignof(std::max_align_t)) p = std::malloc(n ? n : 1);
    else if (posix_memalign(&p, align, n ? n : 1) != 0) p = nullptr;
    if (!p) throw std::bad_alloc();
    return p;
}
inline std::atomic<int>& alive() {
    static std::atomic<int> n{0};
    return n;
}
}  // namespace ipp_harness_spsc

void* operator new(std::size_t n) { return ipp_harness_spsc::take(n, 1); }
void* operator new[](std::size_t n) { return ipp_harness_spsc::take(n, 1); }
void* operator new(std::size_t n, std::align_val_t a) { return ipp_harness_spsc::take(n, static_cast<std::size_t>(a)); }
void* operator new[](std::size_t n, std::align_val_t a) { return ipp_harness_spsc::take(n, static_cast<std::size_t>(a)); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p, std::size_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t) noexcept { std::free(p); }
void operator delete(void* p, std::align_val_t) noexcept { std::free(p); }
void operator delete[](void* p, std::align_val_t) noexcept { std::free(p); }
void operator delete(void* p, std::size_t, std::align_val_t) noexcept { std::free(p); }
void operator delete[](void* p, std::size_t, std::align_val_t) noexcept { std::free(p); }

// Two halves with a pause between them, so that reading a slot while it is being filled shows.
class IppItem {
    int left_, right_;

    void moveFrom(IppItem& o) {
        left_ = o.left_;
        if (left_ % 3 == 0) std::this_thread::yield();
        right_ = o.right_;
        o.left_ = o.right_ = -1;
    }

public:
    explicit IppItem(int v) : left_(v), right_(v) { ++ipp_harness_spsc::alive(); }
    IppItem(IppItem&& o) noexcept : left_(-1), right_(-1) {
        ++ipp_harness_spsc::alive();
        moveFrom(o);
    }
    IppItem& operator=(IppItem&& o) noexcept {
        if (this != &o) moveFrom(o);
        return *this;
    }
    ~IppItem() {
        left_ = right_ = -1;
        --ipp_harness_spsc::alive();
    }
    int value() const { return left_ == right_ ? left_ : -2; }
};

class SpscCheck {
    using Ring = ::SpscRing<IppItem>;
    std::size_t capacity_;
    std::unique_ptr<Ring> ring_;

    template <class F>
    static auto counted(F f) {
        struct Scope {
            Scope() { ipp_harness_spsc::counter().on = true; }
            ~Scope() { ipp_harness_spsc::counter().on = false; }
        } scope;
        return f();
    }

public:
    explicit SpscCheck(int capacity) : capacity_(static_cast<std::size_t>(capacity)) {
        ipp_harness_spsc::alive() = 0;
        ipp_harness_spsc::counter().news = 0;
        ring_ = std::make_unique<Ring>(capacity_);
    }

    bool push(int v) {
        IppItem item(v);
        return counted([&] { return ring_->tryPush(std::move(item)); });
    }
    int pop() {
        const std::optional<IppItem> item = counted([&] { return ring_->tryPop(); });
        return item ? item->value() : -1;
    }
    int refused(int v) {
        IppItem item(v);
        counted([&] { return ring_->tryPush(std::move(item)); });
        return item.value();
    }
    int alive() { return ipp_harness_spsc::alive(); }
    int allocations() { return ipp_harness_spsc::counter().news; }
    int destroy() {
        ring_.reset();
        return alive();
    }

    std::vector<int> transfer(int items) {
        using Clock = std::chrono::steady_clock;
        const int before = alive();
        int right = 0;
        {
            Ring ring(capacity_);
            std::atomic<bool> over{false};
            std::thread consumer([&] {
                for (int got = 0; got < items;) {
                    const bool last = over;  // read before the ring, so that nothing pushed is overlooked
                    const std::optional<IppItem> item = ring.tryPop();
                    if (item) {
                        right += item->value() == got ? 1 : 0;
                        ++got;
                    } else if (last) {
                        break;
                    } else {
                        std::this_thread::yield();
                    }
                }
            });
            for (int i = 0; i < items; ++i) {
                // A producer that is refused for this long will be refused for ever.
                const auto end = Clock::now() + std::chrono::milliseconds(1000);
                IppItem item(i);
                bool in = false;
                while (!(in = ring.tryPush(std::move(item))) && Clock::now() < end) std::this_thread::yield();
                if (!in) break;
            }
            over = true;
            consumer.join();
        }
        return {right, alive() - before};
    }
};

#include <bits/stdc++.h>
using namespace std;

template <class T>
class SpscRing {
    const size_t capacity;
    T* const slots;

    // Each group is used by one thread, and lies on a cache line of its own.
    alignas(64) atomic<size_t> pushed{0};  // written by the producer only
    size_t poppedSeen = 0;                 // the producer's last look at `popped`
    alignas(64) atomic<size_t> popped{0};  // written by the consumer only
    size_t pushedSeen = 0;                 // the consumer's last look at `pushed`

public:
    explicit SpscRing(size_t capacity) : capacity(capacity), slots(allocator<T>().allocate(capacity)) {}

    ~SpscRing() {
        for (size_t i = popped; i != pushed; ++i) destroy_at(slots + i % capacity);
        allocator<T>().deallocate(slots, capacity);
    }

    SpscRing(const SpscRing&) = delete;
    SpscRing& operator=(const SpscRing&) = delete;

    bool tryPush(T&& item) {
        const size_t back = pushed.load(memory_order_relaxed);
        if (back - poppedSeen == capacity) {
            poppedSeen = popped.load(memory_order_acquire);
            if (back - poppedSeen == capacity) return false;
        }
        construct_at(slots + back % capacity, move(item));
        pushed.store(back + 1, memory_order_release);
        return true;
    }

    optional<T> tryPop() {
        const size_t front = popped.load(memory_order_relaxed);
        if (front == pushedSeen) {
            pushedSeen = pushed.load(memory_order_acquire);
            if (front == pushedSeen) return nullopt;
        }
        T* slot = slots + front % capacity;
        optional<T> item(move(*slot));
        destroy_at(slot);
        popped.store(front + 1, memory_order_release);
        return item;
    }
};

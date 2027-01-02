#include <bits/stdc++.h>
using namespace std;

template <class T>
class BlockingQueue {
    mutex m;
    condition_variable notFull, notEmpty;
    deque<T> items;
    size_t capacity;

public:
    explicit BlockingQueue(int capacity) : capacity(capacity) {}

    void put(T item) {
        unique_lock<mutex> lock(m);
        notFull.wait(lock, [&] { return items.size() < capacity; });
        items.push_back(move(item));
        notEmpty.notify_one();
    }

    T take() {
        unique_lock<mutex> lock(m);
        notEmpty.wait(lock, [&] { return !items.empty(); });
        T item = move(items.front());
        items.pop_front();
        notFull.notify_one();
        return item;
    }

    int size() {
        lock_guard<mutex> lock(m);
        return static_cast<int>(items.size());
    }
};

#include <bits/stdc++.h>
using namespace std;

template <class T>
class BlockingQueue {
public:
    explicit BlockingQueue(int capacity) {
    }

    // Adds the item at the back; waits while the queue is full.
    void put(T item) {
    }

    // Removes and returns the front item; waits while the queue is empty.
    T take() {
        return T();
    }

    int size() {
        return 0;
    }
};

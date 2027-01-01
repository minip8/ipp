#include <bits/stdc++.h>
using namespace std;

class ReadingQueue {
    vector<int> value;
    vector<char> waiting;
    // Sensor numbers in order of arrival. Each is in here at most once, so the ring cannot overflow.
    vector<int> ring;
    int head = 0, count = 0;

public:
    ReadingQueue(int sensors) : value(sensors), waiting(sensors), ring(sensors) {}

    bool push(int sensor, int newest) {
        value[sensor] = newest;
        if (waiting[sensor]) return false;
        waiting[sensor] = 1;
        int back = head + count;
        if (back >= (int)ring.size()) back -= ring.size();
        ring[back] = sensor;
        count++;
        return true;
    }

    vector<int> pop() {
        if (count == 0) return {};
        int sensor = ring[head];
        if (++head == (int)ring.size()) head = 0;
        count--;
        waiting[sensor] = 0;
        return {sensor, value[sensor]};
    }

    int size() { return count; }
};

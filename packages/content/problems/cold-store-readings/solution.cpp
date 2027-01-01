#include <bits/stdc++.h>
using namespace std;

class ColdStore {
    using Reading = pair<int, int>;  // value, number

    int size, drop, next = 0;
    deque<Reading> readings, candidates;  // candidates: values from large to small
    set<Reading> top, rest;               // the `drop` largest, and the others
    long long sum = 0, restSum = 0;

    static int floorMean(long long total, long long count) {
        long long q = total / count;
        return total % count < 0 ? q - 1 : q;
    }

    void dropOldest() {
        Reading old = readings.front();
        readings.pop_front();
        sum -= old.first;
        if (candidates.front() == old) candidates.pop_front();
        if (rest.erase(old)) {
            restSum -= old.first;
            return;
        }
        top.erase(old);
        if (!rest.empty()) {
            auto largest = prev(rest.end());
            restSum -= largest->first;
            top.insert(*largest);
            rest.erase(largest);
        }
    }

public:
    ColdStore(int size, int drop) : size(size), drop(drop) {}

    void record(int value) {
        if ((int)readings.size() == size) dropOldest();
        Reading reading{value, next++};
        readings.push_back(reading);
        sum += value;
        while (!candidates.empty() && candidates.back().first <= value) candidates.pop_back();
        candidates.push_back(reading);
        top.insert(reading);
        if ((int)top.size() > drop) {
            auto smallest = top.begin();
            restSum += smallest->first;
            rest.insert(*smallest);
            top.erase(smallest);
        }
    }

    int highest() { return candidates.front().first; }

    int average() { return floorMean(sum, readings.size()); }

    int steadyAverage() { return rest.empty() ? 0 : floorMean(restSum, rest.size()); }
};

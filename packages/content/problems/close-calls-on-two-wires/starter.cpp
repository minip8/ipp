#include <bits/stdc++.h>
using namespace std;

// Leave this as it is.
struct Reading {
    int value;
};
using ReadingPtr = shared_ptr<const Reading>;

class Solution {
public:
    // Calls emit(a, b) for every a from the first wire and b from the second with |a - b| < limit.
    // first() and second() wait for the next reading, and return null at the end.
    void pairUp(const function<ReadingPtr()>& first, const function<ReadingPtr()>& second, int limit,
                const function<void(int, int)>& emit) {
    }
};

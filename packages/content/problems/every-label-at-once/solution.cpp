#include <bits/stdc++.h>
using namespace std;

class ShelfLabels {
    vector<int> own, writtenIn;  // each label's own number, and the round in which it was written
    int all = 0, round = 0;      // number of the last writeAll, and how many there were

public:
    ShelfLabels(int n) : own(n), writtenIn(n) {}

    int read(int label) { return writtenIn[label] == round ? own[label] : all; }

    void write(int label, int number) {
        own[label] = number;
        writtenIn[label] = round;
    }

    void writeAll(int number) {
        all = number;
        round++;
    }
};

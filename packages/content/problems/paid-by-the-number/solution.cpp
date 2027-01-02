#include <bits/stdc++.h>
using namespace std;

// Shed 0 asks "how many of yours are at most x?" and halves the range of possible weights each time.
class Shed {
    int me, sheds;
    vector<int> weights;
    function<void(int, vector<int>)> send;
    function<void(int)> report;
    // Only shed 0 uses the rest. The answer is always in low..high.
    int low = -1'000'000'000, high = 1'000'000'000;
    int place = 0;  // position of the middle weight; 0 until the first round is over
    int x = 0, count = 0, waiting = 0;

    int atMost(int limit) const {
        return static_cast<int>(upper_bound(weights.begin(), weights.end(), limit) - weights.begin());
    }

    void ask(int value) {
        x = value;
        count = atMost(x);
        waiting = sheds - 1;
        for (int other = 1; other < sheds; ++other) send(other, {x});
        next();
    }

    void next() {
        if (waiting > 0) return;
        if (place == 0) place = (count + 1) / 2;
        else if (count >= place) high = x;
        else low = x + 1;
        if (low == high) report(low);
        else ask(low + (high - low) / 2);  // rounds down for negative numbers too
    }

public:
    Shed(int me, int sheds, vector<int> weights,
         function<void(int to, vector<int> numbers)> send,
         function<void(int weight)> report)
        : me(me), sheds(sheds), weights(move(weights)), send(move(send)), report(move(report)) {
        sort(this->weights.begin(), this->weights.end());
    }

    void start() {
        if (me == 0) ask(high);  // every weight is at most this: the first round counts them all
    }

    void receive(int sender, vector<int> numbers) {
        if (me != 0) {
            send(0, {atMost(numbers[0])});
            return;
        }
        count += numbers[0];
        --waiting;
        next();
    }
};

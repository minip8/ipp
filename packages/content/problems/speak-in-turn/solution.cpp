#include <bits/stdc++.h>
using namespace std;

class Turns {
    const int n, last;
    mutex m;
    vector<condition_variable> mine;  // thread i sleeps on mine[i]
    int next = 0;

public:
    Turns(int n, int last) : n(n), last(last), mine(n) {}

    void run(int id, const function<void(int)>& say) {
        for (int k = id; k <= last; k += n) {
            unique_lock<mutex> lock(m);
            mine[id].wait(lock, [&] { return next == k; });
            say(k);
            next = k + 1;
            mine[next % n].notify_one();
        }
    }
};

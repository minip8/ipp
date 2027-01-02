#include <bits/stdc++.h>
using namespace std;

class Turns {
public:
    Turns(int n, int last) {
    }

    // Called once by each thread. Calls say(k) for every k up to last with k % n == id, in turn.
    void run(int id, const function<void(int)>& say) {
    }
};

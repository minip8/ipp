#include <bits/stdc++.h>
using namespace std;

class Shed {
public:
    Shed(int me, int sheds, vector<int> weights,
         function<void(int to, vector<int> numbers)> send,
         function<void(int weight)> report) {
    }

    // Called once in every shed, before any telegram arrives.
    void start() {
    }

    // A telegram has arrived.
    void receive(int sender, vector<int> numbers) {
    }
};

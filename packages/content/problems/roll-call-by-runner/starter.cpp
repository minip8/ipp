#include <bits/stdc++.h>
using namespace std;

class Camp {
public:
    Camp(int me, int parent, vector<int> children,
         function<void(int to, string text)> send,
         function<void(int minutes)> remind,
         function<void(string question, string answer)> report) {
    }

    // Only in camp 0: somebody asks "count" or "shape".
    void ask(string question) {
    }

    // A runner has arrived from the parent or a child.
    void receive(int sender, string text) {
    }

    // A reminder is due.
    void wake() {
    }
};

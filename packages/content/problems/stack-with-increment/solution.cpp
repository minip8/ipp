#include <bits/stdc++.h>
using namespace std;

class IncrementStack {
    int maxSize;
    vector<long long> stack, inc;  // inc[i]: still owed to every element at index <= i

public:
    IncrementStack(int maxSize) : maxSize(maxSize) {}

    void push(int x) {
        if ((int)stack.size() < maxSize) {
            stack.push_back(x);
            inc.push_back(0);
        }
    }

    long long pop() {
        if (stack.empty()) return -1;
        long long owed = inc.back();
        inc.pop_back();
        if (!inc.empty()) inc.back() += owed;
        long long top = stack.back() + owed;
        stack.pop_back();
        return top;
    }

    void increment(int k, int val) {
        int i = min(k, (int)stack.size()) - 1;
        if (i >= 0) inc[i] += val;
    }
};

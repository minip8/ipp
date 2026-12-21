#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int run(string program) {
        const long long LIMIT = (1 << 20) - 1;
        vector<long long> stack;
        istringstream in(program);
        string word;
        while (in >> word) {
            long long value;
            if (word == "POP") {
                if (stack.empty()) return -1;
                stack.pop_back();
                continue;
            } else if (word == "DUP") {
                if (stack.empty()) return -1;
                value = stack.back();
            } else if (word == "+" || word == "-") {
                if (stack.size() < 2) return -1;
                long long a = stack.back(); stack.pop_back();
                long long b = stack.back(); stack.pop_back();
                value = word == "+" ? a + b : a - b;
            } else {
                value = stoll(word);
            }
            if (value < 0 || value > LIMIT) return -1;
            stack.push_back(value);
        }
        return stack.empty() ? -1 : (int)stack.back();
    }
};

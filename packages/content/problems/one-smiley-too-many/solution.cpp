#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string repair(string message) {
        int opened = 0, closed = 0;
        size_t end = 0;  // the kept characters are written over the front of the message
        for (char c : message) {
            if (c == ')' && closed == opened) continue;
            opened += c == '(';
            closed += c == ')';
            message[end++] = c;
        }
        message.resize(end);
        end = 0;
        for (char c : message) {
            if (c == '(' && closed-- <= 0) continue;
            message[end++] = c;
        }
        message.resize(end);
        return message;
    }
};

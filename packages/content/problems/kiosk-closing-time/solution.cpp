#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> closingTimes(vector<string>& lines) {
        vector<int> result;
        bool reading = false;
        int hours = 0, balance = 0, highest = 0, best = 0;
        for (auto& line : lines) {
            istringstream words(line);
            string word;
            while (words >> word) {
                if (word == "open") {
                    reading = true;
                    hours = balance = highest = best = 0;
                } else if (!reading) {
                    continue;
                } else if (word == "shut") {
                    result.push_back(best);
                    reading = false;
                } else if (word == "busy" || word == "quiet") {
                    hours++;
                    balance += word == "busy" ? 1 : -1;
                    if (balance > highest) {
                        highest = balance;
                        best = hours;
                    }
                } else {
                    reading = false;
                }
            }
        }
        return result;
    }
};

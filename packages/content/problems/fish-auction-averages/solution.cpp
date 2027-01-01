#include <bits/stdc++.h>
using namespace std;

class FishAuction {
    struct Sales {
        int last = 0;  // number of the last sale used
        vector<int> times;
        vector<long long> money{0}, kilos{0};  // totals of the first i sales
    };
    unordered_map<string, Sales> byFish;

public:
    bool sale(string fish, int number, int time, int price, int kilos) {
        Sales& s = byFish[fish];
        if (number <= s.last) return false;
        s.last = number;
        s.times.push_back(time);
        s.money.push_back(s.money.back() + (long long)price * kilos);
        s.kilos.push_back(s.kilos.back() + kilos);
        return true;
    }

    int average(string fish, int time, int window) {
        auto it = byFish.find(fish);
        if (it == byFish.end()) return -1;
        Sales& s = it->second;
        size_t first = upper_bound(s.times.begin(), s.times.end(), time - window) - s.times.begin();
        if (first == s.times.size()) return -1;
        return (s.money.back() - s.money[first]) / (s.kilos.back() - s.kilos[first]);
    }
};

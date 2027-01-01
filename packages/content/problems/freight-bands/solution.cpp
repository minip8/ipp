#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    long long freight(string country, vector<string>& order, vector<string>& tariff) {
        unordered_map<string, long long> wanted;
        long long uncovered = 0, total = 0;
        for (auto& line : order) {
            istringstream in(line);
            string product;
            long long quantity;
            in >> product >> quantity;
            wanted[product] += quantity;
            uncovered += quantity;
        }
        for (auto& line : tariff) {
            istringstream in(line);
            string where, product, last, kind;
            long long first, cents;
            in >> where >> product >> first >> last >> kind >> cents;
            auto it = wanted.find(product);
            if (where != country || it == wanted.end()) continue;
            long long end = last == "*" ? it->second : min(it->second, stoll(last));
            long long units = end - first + 1;
            if (units <= 0) continue;
            uncovered -= units;
            total += kind == "each" ? units * cents : cents;
        }
        return uncovered ? -1 : total;
    }
};

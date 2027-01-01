#include <bits/stdc++.h>
using namespace std;

class Solution {
    static constexpr int LAST = 100000;
    vector<long long> tree;  // Fenwick tree: amount due per day

    void add(int day, long long amount) {
        for (; day <= LAST; day += day & -day) tree[day] += amount;
    }

public:
    vector<long long> balances(int savings, vector<vector<int>>& bills, vector<vector<int>>& requests) {
        tree.assign(LAST + 1, 0);
        for (auto& bill : bills) add(bill[1], bill[0]);
        vector<vector<int>> current = bills;
        vector<long long> answers;
        for (auto& request : requests) {
            if (request.size() == 1) {
                long long left = savings;
                for (int day = request[0]; day > 0; day -= day & -day) left -= tree[day];
                answers.push_back(left);
            } else {
                auto& bill = current[request[0]];
                add(bill[1], -bill[0]);
                bill = {request[1], request[2]};
                add(bill[1], bill[0]);
            }
        }
        return answers;
    }
};

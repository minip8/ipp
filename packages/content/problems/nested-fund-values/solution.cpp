#include <bits/stdc++.h>
using namespace std;

class Solution {
    enum State { NEW, OPEN, DONE };
    unordered_map<string, int> price, index;
    vector<State> state;
    vector<int> value;

    int fund(int i, vector<vector<string>>& holdings, vector<vector<int>>& weights) {
        if (state[i] == DONE) return value[i];
        if (state[i] == OPEN) return -1;  // a cycle
        state[i] = OPEN;
        long long sum = 0;
        bool known = true;
        for (size_t j = 0; j < holdings[i].size() && known; j++) {
            const string& name = holdings[i][j];
            int v = -1;
            if (auto p = price.find(name); p != price.end()) v = p->second;
            else if (auto f = index.find(name); f != index.end()) v = fund(f->second, holdings, weights);
            if (v < 0) known = false;
            else sum += (long long)v * weights[i][j];
        }
        state[i] = DONE;
        return value[i] = known ? int(sum / 10000) : -1;
    }

public:
    vector<int> fundValues(vector<string>& stocks, vector<int>& prices, vector<string>& funds,
                           vector<vector<string>>& holdings, vector<vector<int>>& weights) {
        for (size_t i = 0; i < stocks.size(); i++) price[stocks[i]] = prices[i];
        for (size_t i = 0; i < funds.size(); i++) index[funds[i]] = i;
        state.assign(funds.size(), NEW);
        value.assign(funds.size(), -1);
        for (size_t i = 0; i < funds.size(); i++) fund(i, holdings, weights);
        return value;
    }
};

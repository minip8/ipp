#include <bits/stdc++.h>
using namespace std;

class Solution {
    // For each move, whether the pattern ends there (Knuth-Morris-Pratt).
    static vector<char> matches(const vector<int>& moves, const vector<int>& pattern) {
        int k = pattern.size(), have = 0;
        vector<int> fail(k);  // longest proper prefix that is also a suffix of the first j + 1 entries
        for (int j = 1; j < k; j++) {
            while (have && pattern[j] != pattern[have]) have = fail[have - 1];
            if (pattern[j] == pattern[have]) have++;
            fail[j] = have;
        }
        vector<char> ends;
        have = 0;
        for (int move : moves) {
            while (have && move != pattern[have]) have = fail[have - 1];
            if (move == pattern[have]) have++;
            ends.push_back(have == k);
            if (have == k) have = fail[k - 1];
        }
        return ends;
    }

public:
    vector<int> coinsHeld(vector<int>& prices, vector<int>& buy, vector<int>& sell) {
        vector<int> moves;
        for (size_t i = 1; i < prices.size(); i++)
            moves.push_back((prices[i] > prices[i - 1]) - (prices[i] < prices[i - 1]));
        vector<char> bought = matches(moves, buy), sold = matches(moves, sell);
        vector<int> out{0};
        int held = 0;
        for (size_t i = 0; i < moves.size(); i++) {
            if (sold[i] && held) held--;
            if (bought[i]) held++;
            out.push_back(held);
        }
        return out;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
    enum Kind { HighCard, OnePair, TwoPairs, Three, Straight, Flush, FullHouse, Four, StraightFlush };

    // A better hand has a larger key, and equally good hands have the same key.
    static pair<Kind, vector<int>> key(const vector<string>& hand) {
        map<int, int> counts;
        bool flush = true;
        for (auto& card : hand) {
            counts[(int)string("23456789TJQKA").find(card[0]) + 2]++;
            flush = flush && card[1] == hand[0][1];
        }
        vector<pair<int, int>> groups;  // (how often, rank)
        for (auto& [rank, count] : counts) groups.push_back({count, rank});
        sort(groups.rbegin(), groups.rend());
        vector<int> ranks;
        for (auto& g : groups) ranks.push_back(g.second);

        int most = groups[0].first;
        if (ranks.size() == 2) return {most == 4 ? Four : FullHouse, ranks};
        if (ranks.size() == 3) return {most == 3 ? Three : TwoPairs, ranks};
        if (ranks.size() == 4) return {OnePair, ranks};
        if (ranks == vector<int>{14, 5, 4, 3, 2}) ranks = {5, 4, 3, 2, 1};
        bool straight = ranks[0] - ranks[4] == 4;
        return {straight && flush ? StraightFlush : flush ? Flush : straight ? Straight : HighCard, ranks};
    }

public:
    vector<int> unbeaten(vector<vector<string>>& hands) {
        vector<int> out;
        pair<Kind, vector<int>> best{HighCard, {}};
        for (int i = 0; i < (int)hands.size(); i++) {
            auto k = key(hands[i]);
            if (k > best) {
                best = k;
                out.clear();
            }
            if (k == best) out.push_back(i);
        }
        return out;
    }
};

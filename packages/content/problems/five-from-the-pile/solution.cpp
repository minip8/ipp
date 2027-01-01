#include <bits/stdc++.h>
using namespace std;

class Solution {
    using Cards = vector<string>;

    static int rankOf(const string& card) {
        switch (card[0]) {
            case 'A': return 14;
            case 'K': return 13;
            case 'Q': return 12;
            case 'J': return 11;
            case '1': return 10;
            default: return card[0] - '0';
        }
    }
    static int suitOf(const string& card) { return (int)string("SHDC").find(card.back()); }

    // The highest straight among these cards, which are in written order; empty if there is none.
    static Cards straight(const Cards& options) {
        vector<string> first(15);
        for (auto& c : options)
            if (first[rankOf(c)].empty()) first[rankOf(c)] = c;
        first[1] = first[14];
        for (int high = 14; high >= 5; high--) {
            Cards run;
            for (int r = high; r > high - 5 && !first[r].empty(); r--) run.push_back(first[r]);
            if (run.size() == 5) return run;
        }
        return {};
    }

    static vector<int> ranksOf(const Cards& hand) {
        vector<int> ranks;
        for (auto& c : hand) ranks.push_back(rankOf(c));
        return ranks;
    }

public:
    vector<string> bestFive(vector<string>& pile) {
        Cards cards = pile;
        sort(cards.begin(), cards.end(), [](const string& a, const string& b) {
            return make_pair(-rankOf(a), suitOf(a)) < make_pair(-rankOf(b), suitOf(b));
        });
        vector<Cards> bySuit(4), byRank(15);
        for (auto& c : cards) {
            bySuit[suitOf(c)].push_back(c);
            byRank[rankOf(c)].push_back(c);
        }

        // The name, `count` cards of each given rank, and the highest other cards to make five.
        auto build = [&](const string& name, vector<pair<int, int>> groups) {
            Cards hand{name};
            for (auto [r, count] : groups) hand.insert(hand.end(), byRank[r].begin(), byRank[r].begin() + count);
            for (auto& c : cards) {
                bool used = any_of(groups.begin(), groups.end(), [&](auto& g) { return g.first == rankOf(c); });
                if (!used && hand.size() < 6) hand.push_back(c);
            }
            return hand;
        };
        auto named = [](const string& name, Cards hand) {
            hand.insert(hand.begin(), name);
            return hand;
        };

        Cards best;
        for (auto& suit : bySuit) {
            Cards run = straight(suit);
            if (!run.empty() && (best.empty() || rankOf(run[0]) > rankOf(best[0]))) best = run;
        }
        if (!best.empty()) return named("straight flush", best);

        int four = 0, three = 0;
        vector<int> two;  // ranks with at least two cards, from high to low
        for (int r = 14; r >= 2; r--) {
            if (byRank[r].size() == 4 && !four) four = r;
            if (byRank[r].size() == 3 && !three) three = r;
            if (byRank[r].size() >= 2) two.push_back(r);
        }
        if (four) return build("four of a kind", {{four, 4}});
        if (three && two.size() > 1) return build("full house", {{three, 3}, {two[0] == three ? two[1] : two[0], 2}});

        for (auto& suit : bySuit) {
            if (suit.size() < 5) continue;
            Cards hand(suit.begin(), suit.begin() + 5);
            if (best.empty() || ranksOf(hand) > ranksOf(best)) best = hand;
        }
        if (!best.empty()) return named("flush", best);

        best = straight(cards);
        if (!best.empty()) return named("straight", best);
        if (three) return build("three of a kind", {{three, 3}});
        if (two.size() > 1) return build("two pairs", {{two[0], 2}, {two[1], 2}});
        if (two.size() == 1) return build("pair", {{two[0], 2}});
        return build("high card", {});
    }
};

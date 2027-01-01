#include <bits/stdc++.h>
using namespace std;

class CardTable {
    static constexpr int PLAYERS = 4;
    enum class Suit { Clubs, Diamonds, Hearts, Spades };

    struct Card {
        Suit suit;
        int rank;  // 2..14, ace high
        auto operator<=>(const Card&) const = default;
    };

    static inline const string RANKS = "23456789TJQKA", SUITS = "CDHS";

    static Card parse(const string& s) {
        return {static_cast<Suit>(SUITS.find(s[1])), static_cast<int>(RANKS.find(s[0])) + 2};
    }
    static string text(const Card& c) {
        return {RANKS[c.rank - 2], SUITS[static_cast<int>(c.suit)]};
    }
    static int points(const Card& c) { return c.rank == 5 ? 5 : c.rank == 10 || c.rank == 13 ? 10 : 0; }

    array<set<Card>, PLAYERS> hands;
    vector<Card> trick;  // in the order played
    int turn = 0;
    vector<int> score = vector<int>(PLAYERS);

    bool allowed(int player, const Card& card) const {
        if (trick.empty() || card.suit == trick[0].suit) return true;
        return none_of(hands[player].begin(), hands[player].end(),
                       [&](const Card& c) { return c.suit == trick[0].suit; });
    }

    void putDown(Card card) {
        hands[turn].erase(card);
        trick.push_back(card);
        turn = (turn + 1) % PLAYERS;
        if (trick.size() < PLAYERS) return;
        // Everybody has played, so turn is back at the leader.
        int best = 0, worth = 0;
        for (int i = 0; i < PLAYERS; i++) {
            worth += points(trick[i]);
            if (trick[i].suit == trick[0].suit && trick[i].rank > trick[best].rank) best = i;
        }
        turn = (turn + best) % PLAYERS;
        score[turn] += worth;
        trick.clear();
    }

public:
    CardTable(vector<string>& deck) {
        for (size_t i = 0; i < deck.size(); i++) hands[i % PLAYERS].insert(parse(deck[i]));
    }

    vector<string> hand(int player) {
        vector<string> out;
        for (const Card& c : hands[player]) out.push_back(text(c));
        return out;
    }

    int play(int player, string card) {
        Card c = parse(card);
        if (player != turn || !hands[player].count(c) || !allowed(player, c)) return -1;
        putDown(c);
        return turn;
    }

    int autoPlay(int turns) {
        for (; turns > 0 && !hands[turn].empty(); turns--)
            putDown(*find_if(hands[turn].begin(), hands[turn].end(),
                             [&](const Card& c) { return allowed(turn, c); }));
        return turn;
    }

    vector<int> scores() { return score; }

    int winner() { return max_element(score.begin(), score.end()) - score.begin(); }
};

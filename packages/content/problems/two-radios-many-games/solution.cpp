#include <bits/stdc++.h>
using namespace std;

class RadioCheck {
    struct Ahead {
        int radio;            // the station that is ahead in this game
        queue<string> moves;  // what the other one has not said yet; never empty between calls
    };
    unordered_map<int, Ahead> games;
    int count = 0;
    bool differ = false;

public:
    RadioCheck() {}

    bool hear(int radio, int game, string move) {
        if (differ) return false;
        auto it = games.try_emplace(game, Ahead{radio, {}}).first;
        auto& [leader, moves] = it->second;
        if (radio == leader) {
            moves.push(move);
            count++;
            return true;
        }
        if (moves.front() != move) {
            differ = true;
            count = 0;
            games.clear();
            return false;
        }
        moves.pop();
        count--;
        if (moves.empty()) games.erase(it);
        return true;
    }

    int waiting() { return count; }

    bool same() { return !differ && count == 0; }
};

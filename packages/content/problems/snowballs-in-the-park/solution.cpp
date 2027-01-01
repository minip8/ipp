#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> afterTheWhistle(vector<string>& orders) {
        map<string, string> placeOf;  // team -> place after the moves
        unordered_set<string> attacked;
        vector<array<string, 2>> helps;  // helper's place, team it helps
        for (auto& order : orders) {
            istringstream in(order);
            string team, place, action, target;
            in >> team >> place >> action >> target;
            if (action == "move") {
                attacked.insert(target);
                place = target;
            } else if (action == "help") {
                helps.push_back({place, target});
            }
            placeOf[team] = place;
        }

        unordered_map<string, int> strength;
        for (auto& [team, place] : placeOf) strength[team] = 1;
        for (auto& [place, target] : helps)
            if (!attacked.count(place)) strength[target]++;

        unordered_map<string, pair<int, int>> best;  // place -> greatest strength, teams that have it
        for (auto& [team, place] : placeOf) {
            auto& [top, count] = best[place];
            if (strength[team] > top) {
                top = strength[team];
                count = 1;
            } else if (strength[team] == top) {
                count++;
            }
        }

        vector<string> result;
        for (auto& [team, place] : placeOf) {
            bool stays = best[place] == pair(strength[team], 1);
            result.push_back(team + " " + (stays ? place : "out"));
        }
        return result;
    }
};

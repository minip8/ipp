#include <bits/stdc++.h>
using namespace std;

class QuizBoard {
    unordered_map<string, long long> score;
    set<pair<long long, string>> board;  // (-score, team)

    void move(const string& team, long long to) {
        auto it = score.find(team);
        if (it != score.end()) board.erase({-it->second, team});
        score[team] = to;
        board.insert({-to, team});
    }

public:
    QuizBoard(vector<string>& teams, vector<int>& scores) {
        for (size_t i = 0; i < teams.size(); i++) move(teams[i], scores[i]);
    }

    void setScore(string team, int s) { move(team, s); }

    void addPoints(string team, int points) {
        auto it = score.find(team);
        move(team, (it == score.end() ? 0 : it->second) + points);
    }

    vector<string> top(int k) {
        vector<string> names;
        for (auto it = board.begin(); it != board.end() && (int)names.size() < k; ++it) names.push_back(it->second);
        return names;
    }
};

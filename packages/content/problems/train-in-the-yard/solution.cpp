#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int fewestMoves(vector<string>& yard, vector<vector<int>>& train, vector<int>& goal) {
        int rows = yard.size(), cols = yard[0].size();
        string start;  // one character per cell of the train, engine first
        for (auto& cell : train) start += char(cell[0] * cols + cell[1]);
        char target = char(goal[0] * cols + goal[1]);
        const int dr[] = {-1, 1, 0, 0}, dc[] = {0, 0, -1, 1};
        unordered_map<string, int> moves{{start, 0}};
        queue<string> todo;
        todo.push(start);
        while (!todo.empty()) {
            string state = todo.front();
            todo.pop();
            int made = moves[state];
            if (state[0] == target) return made;
            string kept = state.substr(0, state.size() - 1);  // still occupied once the last car has left
            for (int d = 0; d < 4; d++) {
                int r = state[0] / cols + dr[d], c = state[0] % cols + dc[d];
                if (r < 0 || r >= rows || c < 0 || c >= cols || yard[r][c] == '#') continue;
                char cell = char(r * cols + c);
                if (kept.find(cell) != string::npos) continue;
                string moved = cell + kept;
                if (moves.emplace(moved, made + 1).second) todo.push(moved);
            }
        }
        return -1;
    }
};

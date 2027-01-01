#include <bits/stdc++.h>
using namespace std;

class Solution {
    // Fewest moves from H to L with one vehicle, or -1.
    int fewestMoves(const vector<string>& island, pair<int, int> harbour, char own) {
        int rows = island.size(), cols = island[0].size();
        vector<vector<int>> moves(rows, vector<int>(cols, -1));
        queue<pair<int, int>> todo;
        moves[harbour.first][harbour.second] = 0;
        todo.push(harbour);
        while (!todo.empty()) {
            auto [r, c] = todo.front();
            todo.pop();
            if (island[r][c] == 'L') return moves[r][c];
            const int dr[] = {0, 0, 1, -1}, dc[] = {1, -1, 0, 0};
            for (int d = 0; d < 4; d++) {
                int y = r + dr[d], x = c + dc[d];
                if (y < 0 || x < 0 || y >= rows || x >= cols || moves[y][x] != -1) continue;
                if (island[y][x] != own && island[y][x] != 'L') continue;
                moves[y][x] = moves[r][c] + 1;
                todo.push({y, x});
            }
        }
        return -1;
    }

public:
    int bestVehicle(vector<string>& island, vector<int>& minutes, vector<int>& cents) {
        pair<int, int> harbour;
        for (int r = 0; r < (int)island.size(); r++)
            for (int c = 0; c < (int)island[r].size(); c++)
                if (island[r][c] == 'H') harbour = {r, c};
        tuple<long long, long long, int> best{LLONG_MAX, 0, -1};
        for (int v = 0; v < 4; v++) {
            long long moves = fewestMoves(island, harbour, '0' + v);
            if (moves >= 0) best = min(best, {moves * minutes[v], moves * cents[v], v});
        }
        return get<2>(best);
    }
};

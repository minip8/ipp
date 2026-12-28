#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    string commands(vector<string>& cave) {
        int rows = cave.size(), cols = cave[0].size(), start = 0;
        const string names = "DLRU";
        const int dr[] = {1, 0, 0, -1}, dc[] = {0, -1, 1, 0};
        // target[k][i]: the bit of the cell that command k leads to from cell i, 0 for the lift
        vector<vector<int>> target(4, vector<int>(rows * cols, 0));
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) {
                if (cave[r][c] != '.') continue;
                start |= 1 << (r * cols + c);
                for (int k = 0; k < 4; k++) {
                    int y = r + dr[k], x = c + dc[k];
                    if (y < 0 || y >= rows || x < 0 || x >= cols || cave[y][x] == '#') y = r, x = c;
                    target[k][r * cols + c] = cave[y][x] == 'E' ? 0 : 1 << (y * cols + x);
                }
            }
        unordered_map<int, pair<int, int>> came = {{start, {-1, 0}}};
        queue<int> todo({start});
        while (!todo.empty()) {
            int s = todo.front();
            todo.pop();
            if (s == 0) {
                string answer;
                for (; came[s].first != -1; s = came[s].first) answer += names[came[s].second];
                reverse(answer.begin(), answer.end());
                return answer;
            }
            for (int k = 0; k < 4; k++) {
                int t = 0;
                for (int rest = s; rest; rest &= rest - 1) t |= target[k][__builtin_ctz(rest)];
                if (came.emplace(t, make_pair(s, k)).second) todo.push(t);
            }
        }
        return "";
    }
};

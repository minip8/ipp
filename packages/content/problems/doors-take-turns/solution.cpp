#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int firstMinute(vector<string>& rooms) {
        int rows = rooms.size(), cols = rooms[0].size();
        // minute[2 * cell + parity]: first minute of that parity at whose start we can be in the cell
        vector<int> minute(2 * rows * cols, -1);
        queue<int> todo;
        minute[0] = 0;
        todo.push(0);
        while (!todo.empty()) {
            int state = todo.front();
            todo.pop();
            int r = state / 2 / cols, c = state / 2 % cols, odd = state % 2;
            if (r == rows - 1 && c == cols - 1) return minute[state];
            for (int d = -1; d <= 1; d++) {  // d == 0 is staying
                int nr = odd ? r : r + d, nc = odd ? c + d : c;
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || rooms[nr][nc] == '#') continue;
                int next = 2 * (nr * cols + nc) + !odd;
                if (minute[next] != -1) continue;
                minute[next] = minute[state] + 1;
                todo.push(next);
            }
        }
        return -1;
    }
};

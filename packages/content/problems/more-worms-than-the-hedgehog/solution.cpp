#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct State { int me, hog, left, mine, from; char step; };

public:
    string winningSteps(vector<string>& garden) {
        rows = garden.size();
        cols = garden[0].size();
        const int size = rows * cols;
        int me = 0, hog = 0;
        vector<int> wormAt(size, 0);  // the bit of the worm on a square
        vector<vector<int>> away;     // steps from every square to each worm
        for (int s = 0; s < size; s++) {
            char c = garden[s / cols][s % cols];
            if (c == 'B') me = s;
            if (c == 'H') hog = s;
            if (c == 'w') {
                wormAt[s] = 1 << away.size();
                away.push_back(distances(garden, s));
            }
        }
        const int total = away.size(), all = (1 << total) - 1;

        vector<vector<int>> follow(all + 1, vector<int>(size, -1));
        auto hedgehog = [&](int at, int left) {
            int& to = follow[left][at];
            if (to >= 0) return to;
            int target = -1;
            for (int w = 0; w < total; w++) {
                if (left >> w & 1 && (target < 0 || away[w][at] < away[target][at])) target = w;
            }
            for (int d = 0; d < 4 && to < 0; d++) {
                int next = step(garden, at, d);
                if (next >= 0 && away[target][next] < away[target][at]) to = next;
            }
            return to;
        };

        vector<bool> seen((size_t)size * size * (all + 1) * (total + 1));
        auto isNew = [&](const State& s) {
            size_t key = (((size_t)s.me * size + s.hog) * (all + 1) + s.left) * (total + 1) + s.mine;
            if (seen[key]) return false;
            seen[key] = true;
            return true;
        };
        vector<State> queue{{me, hog, all, 0, -1, ' '}};
        isNew(queue[0]);
        for (size_t i = 0; i < queue.size(); i++) {
            for (int d = 0; d < 4; d++) {
                State s = queue[i];
                s.me = step(garden, s.me, d);
                if (s.me < 0) continue;
                s.from = i;
                s.step = NAMES[d];
                if (s.left & wormAt[s.me]) {
                    s.left ^= wormAt[s.me];
                    s.mine++;
                }
                if (s.left) {
                    s.hog = hedgehog(s.hog, s.left);
                    s.left &= ~wormAt[s.hog];
                }
                if (s.left) {
                    if (isNew(s)) queue.push_back(s);
                } else if (2 * s.mine > total) {
                    string path(1, s.step);
                    for (int at = i; at > 0; at = queue[at].from) path += queue[at].step;
                    reverse(path.begin(), path.end());
                    return path;
                }
            }
        }
        return "";
    }

private:
    static constexpr char NAMES[] = "DLRU";
    int rows = 0, cols = 0;

    int step(const vector<string>& garden, int at, int d) {
        static const int DR[] = {1, 0, 0, -1}, DC[] = {0, -1, 1, 0};
        int r = at / cols + DR[d], c = at % cols + DC[d];
        if (r < 0 || r >= rows || c < 0 || c >= cols || garden[r][c] == '#') return -1;
        return r * cols + c;
    }

    vector<int> distances(const vector<string>& garden, int start) {
        vector<int> dist(rows * cols, INT_MAX), queue{start};
        dist[start] = 0;
        for (size_t i = 0; i < queue.size(); i++) {
            for (int d = 0; d < 4; d++) {
                int to = step(garden, queue[i], d);
                if (to >= 0 && dist[to] == INT_MAX) {
                    dist[to] = dist[queue[i]] + 1;
                    queue.push_back(to);
                }
            }
        }
        return dist;
    }
};

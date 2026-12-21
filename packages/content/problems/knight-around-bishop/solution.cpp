#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int minKnightMoves(int n, vector<int>& knight, vector<int>& target, vector<int>& bishop) {
        int br = bishop[0], bc = bishop[1];
        auto attacked = [&](int r, int c) { return !(r == br && c == bc) && abs(r - br) == abs(c - bc); };
        // dist over (row, col, captured): index (r * n + c) * 2 + captured
        vector<int> dist(2 * n * n, -1);
        deque<int> q;
        int start = (knight[0] * n + knight[1]) * 2;
        dist[start] = 0;
        q.push_back(start);
        const int dr[] = {1, 2, 2, 1, -1, -2, -2, -1}, dc[] = {2, 1, -1, -2, -2, -1, 1, 2};
        while (!q.empty()) {
            int s = q.front();
            q.pop_front();
            int captured = s & 1, r = (s >> 1) / n, c = (s >> 1) % n;
            if (r == target[0] && c == target[1]) return dist[s];
            for (int k = 0; k < 8; k++) {
                int nr = r + dr[k], nc = c + dc[k];
                if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
                if (!captured && attacked(nr, nc)) continue;
                int ns = (nr * n + nc) * 2 + (captured || (nr == br && nc == bc));
                if (dist[ns] < 0) {
                    dist[ns] = dist[s] + 1;
                    q.push_back(ns);
                }
            }
        }
        return -1;
    }
};

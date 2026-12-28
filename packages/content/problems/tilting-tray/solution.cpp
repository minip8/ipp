#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> restingCell(vector<string>& tray, vector<int>& start, vector<vector<int>>& tilts, int end) {
        const int dr[] = {0, -1, 1, 0, 0}, dc[] = {0, 0, 0, -1, 1};
        int rows = tray.size(), cols = tray[0].size();
        int r = start[0], c = start[1], now = 0, way = 0;
        tilts.push_back({end, 0});
        for (auto& tilt : tilts) {
            int time = min(tilt[0], end);
            for (int left = way ? time - now : 0; left > 0; left--) {
                int y = r + dr[way], x = c + dc[way];
                if (y < 0 || y >= rows || x < 0 || x >= cols || tray[y][x] == '#') break;
                r = y;
                c = x;
            }
            now = time;
            way = tilt[1];
        }
        return {r, c};
    }
};

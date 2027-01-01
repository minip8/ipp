#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> deliveryFees(vector<string>& town, vector<int>& fees, vector<vector<int>>& homes) {
        int rows = town.size(), cols = town[0].size();
        vector<int> steps(rows * cols, -1), order;  // order doubles as the queue
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                if (town[r][c] == 'B') {
                    steps[r * cols + c] = 0;
                    order.push_back(r * cols + c);
                }
        const int dr[] = {1, -1, 0, 0}, dc[] = {0, 0, 1, -1};
        for (size_t i = 0; i < order.size(); i++) {
            int cell = order[i];
            for (int d = 0; d < 4; d++) {
                int r = cell / cols + dr[d], c = cell % cols + dc[d];
                if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
                int next = r * cols + c;
                if (town[r][c] == '#' || steps[next] != -1) continue;
                steps[next] = steps[cell] + 1;
                order.push_back(next);
            }
        }
        vector<int> answer;
        for (auto& home : homes) {
            int r = home[0], c = home[1];
            bool inside = r >= 0 && r < rows && c >= 0 && c < cols;
            int d = inside ? steps[r * cols + c] : -1;
            answer.push_back(d == -1 ? -1 : fees[min(d, (int)fees.size() - 1)]);
        }
        return answer;
    }
};

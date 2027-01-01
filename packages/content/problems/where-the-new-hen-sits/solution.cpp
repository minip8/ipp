#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> possibleBoxes(vector<int>& hens) {
        int n = hens.size();
        vector<int> count(n + 1, 0);
        for (int box : hens) count[box]++;

        vector<int> boxes;
        bool shared = false;
        int lowest = 0;
        for (; count[lowest] > 0; lowest++) {
            if (count[lowest] > 1) shared = true;
            else if (lowest < n - 1) boxes.push_back(lowest);  // a hen in the last box cannot move
        }
        boxes.push_back(lowest);
        if (shared) {
            // Fewer than n boxes are taken, so lowest < n and the search ends at box n at the latest.
            int next = lowest + 1;
            while (count[next] > 0) next++;
            boxes.push_back(next);
        }
        return boxes;
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int meetingPoint(vector<int>& left, vector<int>& right, int mouth, int a, int b) {
        // Returns the meeting point if it is in this part of the river, else the boat that is, else -1.
        auto find = [&](auto& self, int station) -> int {
            if (station == -1 || station == a || station == b) return station;
            int x = self(self, left[station]);
            int y = self(self, right[station]);
            if (x != -1 && y != -1) return station;
            return x == -1 ? y : x;
        };
        return find(find, mouth);
    }
};

#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Order {
        string code;
        int day, count;
        bool open;
    };
    vector<Order> orders;

    int byNote(const string& note) {
        istringstream words(note);
        string word;
        while (words >> word)
            for (int i = 0; i < (int)orders.size(); i++)
                if (orders[i].open && orders[i].code == word) return i;
        return -1;
    }

    // Earliest day, then smallest difference, then first listed, among differences up to `limit`.
    int byCount(int count, int limit) {
        int best = -1;
        pair<int, int> bestKey;
        for (int i = 0; i < (int)orders.size(); i++) {
            int difference = abs(count - orders[i].count);
            if (!orders[i].open || difference > limit) continue;
            pair<int, int> key{orders[i].day, difference};
            if (best < 0 || key < bestKey) best = i, bestKey = key;
        }
        return best;
    }

public:
    vector<string> matchBoxes(vector<vector<string>>& boxes, vector<vector<string>>& orderList, int slack) {
        orders.clear();
        for (auto& o : orderList) orders.push_back({o[0], stoi(o[1]), stoi(o[2]), true});

        vector<string> result;
        for (auto& box : boxes) {
            int count = stoi(box[1]);
            string rule = "note";
            int found = byNote(box[2]);
            if (found < 0) rule = "exact", found = byCount(count, 0);
            if (found < 0) rule = "close", found = byCount(count, slack);
            if (found < 0) {
                result.push_back(box[0] + " none");
                continue;
            }
            orders[found].open = false;
            result.push_back(box[0] + " " + orders[found].code + " " + rule + " " + to_string(count - orders[found].count));
        }
        return result;
    }
};

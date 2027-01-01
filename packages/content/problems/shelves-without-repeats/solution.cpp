#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> arrange(vector<vector<int>>& shelves, vector<int>& front) {
        unordered_set<int> inFront;  // of any shelf so far
        vector<vector<int>> result;
        for (size_t i = 0; i < shelves.size(); i++) {
            vector<int> kept;
            unordered_set<int> onShelf;
            for (int podcast : shelves[i]) {
                if (onShelf.count(podcast)) continue;
                // front[i] can be -1, so compare as signed numbers.
                if ((int)kept.size() < front[i] && !inFront.insert(podcast).second) continue;
                onShelf.insert(podcast);
                kept.push_back(podcast);
            }
            result.push_back(move(kept));
        }
        return result;
    }
};

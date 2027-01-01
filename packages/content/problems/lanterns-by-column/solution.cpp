#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> columns(vector<int>& left, vector<int>& right) {
        deque<vector<int>> found(1);  // grows at both ends; `zero` is where column 0 is now
        int zero = 0;
        queue<pair<int, int>> todo;
        todo.push({0, 0});
        while (!todo.empty()) {
            auto [lantern, column] = todo.front();
            todo.pop();
            if (column + zero < 0) {
                found.emplace_front();
                zero++;
            } else if (column + zero == (int)found.size()) {
                found.emplace_back();
            }
            found[column + zero].push_back(lantern);
            if (left[lantern] != -1) todo.push({left[lantern], column - 1});
            if (right[lantern] != -1) todo.push({right[lantern], column + 1});
        }
        return {found.begin(), found.end()};
    }
};

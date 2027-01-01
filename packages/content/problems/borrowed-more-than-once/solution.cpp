#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> repeatLoans(vector<int>& loans) {
        unordered_map<int, int> count;
        vector<int> books;  // in the order of their first loan
        for (int book : loans)
            if (++count[book] == 1) books.push_back(book);
        vector<vector<int>> byCount(loans.size() + 1);
        for (int book : books) byCount[count[book]].push_back(book);
        vector<vector<int>> answer;
        for (int c = (int)loans.size(); c >= 2; c--)
            for (int book : byCount[c]) answer.push_back({book, c});
        return answer;
    }
};

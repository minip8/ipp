#include <bits/stdc++.h>
using namespace std;

class Solution {
    static int complete(int a, int b) {
        int c = 0, place = 1;
        for (int i = 0; i < 4; i++, a /= 3, b /= 3, place *= 3) c += ((6 - a % 3 - b % 3) % 3) * place;
        return c;
    }

public:
    long long countSets(vector<string>& cards) {
        static const vector<vector<string>> names = {
            {"1", "2", "3"}, {"red", "green", "purple"}, {"solid", "striped", "empty"}, {"diamond", "oval", "squiggle"}};
        unordered_map<string, pair<int, int>> value;  // word -> (attribute, value)
        for (int a = 0; a < 4; a++)
            for (int v = 0; v < 3; v++) value[names[a][v]] = {a, v};
        const int place[4] = {1, 3, 9, 27};
        long long cnt[81] = {};
        for (const string& card : cards) {
            istringstream in(card);
            string word;
            int code = 0;
            while (in >> word) {
                auto [a, v] = value.at(word);
                code += v * place[a];
            }
            cnt[code]++;
        }
        long long total = 0;
        for (int a = 0; a < 81; a++) total += cnt[a] * (cnt[a] - 1) * (cnt[a] - 2) / 6;
        for (int a = 0; a < 81; a++)
            for (int b = a + 1; b < 81; b++) {
                int c = complete(a, b);
                if (c > b) total += cnt[a] * cnt[b] * cnt[c];
            }
        return total;
    }
};

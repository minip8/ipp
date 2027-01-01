#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> mirrorTunes(string strip) {
        int n = strip.size();
        unordered_set<string> found;
        for (int centre = 0; centre < 2 * n - 1; centre++) {
            int left = centre / 2, right = left + centre % 2;
            while (left >= 0 && right < n && strip[left] == strip[right]) {
                found.insert(strip.substr(left, right - left + 1));
                left--;
                right++;
            }
        }
        vector<string> tunes(found.begin(), found.end());
        sort(tunes.begin(), tunes.end(), [](const string& a, const string& b) {
            return a.size() != b.size() ? a.size() < b.size() : a < b;
        });
        return tunes;
    }
};

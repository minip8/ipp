#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> noticeLog(vector<vector<string>>& passes, vector<vector<string>>& changes) {
        unordered_map<string, vector<int>> own;
        for (int j = 0; j < (int)changes.size(); j++) own[changes[j][1]].push_back(j);

        struct Line { long long day; int kind, position; string text; };  // kind: 0 change, 1 notice
        vector<Line> lines;
        for (int i = 0; i < (int)passes.size(); i++) {
            const string& name = passes[i][0];
            string tier = passes[i][1];
            long long since = stoll(passes[i][2]);  // the first day on which `end` and `tier` hold
            long long end = since + stoll(passes[i][3]);
            auto add = [&](long long day, int kind, int position, const string& word) {
                lines.push_back({day, kind, position, to_string(day) + " " + name + " " + tier + " " + word});
            };
            add(since, 1, i, "started");
            for (int j : own[name]) {
                long long day = stoll(changes[j][0]);
                if (since <= end - 7 && end - 7 < day) add(end - 7, 1, i, "reminder");
                if (changes[j][2] == "tier") {
                    tier = changes[j][3];
                    add(day, 0, j, "switched");
                } else {
                    end += stoll(changes[j][3]);
                    add(day, 0, j, "extended");
                }
                since = day;
            }
            if (since <= end - 7) add(end - 7, 1, i, "reminder");
            add(end, 1, i, "ended");
        }
        // Stable, so "started" stays before a "reminder" of the same day.
        stable_sort(lines.begin(), lines.end(), [](const Line& a, const Line& b) {
            return tie(a.day, a.kind, a.position) < tie(b.day, b.kind, b.position);
        });
        vector<string> out;
        for (auto& line : lines) out.push_back(move(line.text));
        return out;
    }
};

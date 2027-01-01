#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<string>> findRecurring(vector<vector<string>>& charges) {
        // first[m] is the day number of the 1st of month m, counted from January 2000.
        vector<int> first(1202, 0);
        const int lengths[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
        for (int m = 0; m + 1 < 1202; m++) {
            int year = 2000 + m / 12;
            bool leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
            first[m + 1] = first[m] + lengths[m % 12] + (m % 12 == 1 && leap);
        }

        map<tuple<string, int, string>, map<int, pair<int, string>>> groups;  // day -> (month, date)
        for (auto& c : charges) {
            int month = (stoi(c[0].substr(0, 4)) - 2000) * 12 + stoi(c[0].substr(5, 2)) - 1;
            int day = first[month] + stoi(c[0].substr(8)) - 1;
            groups[{c[1], stoi(c[2]), c[3]}][day] = {month, c[0]};
        }

        vector<vector<string>> rows;
        for (auto& [key, days] : groups) {
            tuple<int, int, int> best{2, 0, 0};  // (number of dates, -step, -first day)
            const int steps[] = {1, 7};
            for (int rank = 0; rank < 2; rank++) {
                int step = steps[rank];
                for (auto& [start, info] : days) {
                    if (days.count(start - step)) continue;
                    int count = 1;
                    while (days.count(start + count * step)) count++;
                    best = max(best, make_tuple(count, -rank, -start));
                }
            }
            int broken[31] = {};  // day of the month -> first month missing from the latest chain for that day
            for (auto& [start, info] : days) {
                int month = info.first, offset = start - first[month];
                if (month < broken[offset]) continue;  // an earlier chain for the same day contains this date
                int m = month + 1;
                while (m < 1200 && days.count(min(first[m] + offset, first[m + 1] - 1))) m++;
                broken[offset] = m;
                best = max(best, make_tuple(m - month, -2, -start));
            }
            auto [count, rank, start] = best;
            if (count < 3) continue;
            const char* names[] = {"daily", "weekly", "monthly"};
            rows.push_back({get<0>(key), to_string(get<1>(key)), get<2>(key), names[-rank], days[-start].second, to_string(count)});
        }
        return rows;
    }
};

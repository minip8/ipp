#include <bits/stdc++.h>
using namespace std;

struct Entry {
    int position;
    int hive;
    int grams;
};

class HiveLog {
    // All entries of one hive, in the order of the log.
    list<Entry> entriesOf(list<Entry> log, int hive) {
        list<Entry> mine;
        auto it = log.begin();
        while ((it = find_if(it, log.end(), [=](Entry e) { return !(e.hive ^ hive); })) != log.end()) {
            mine.push_back(*it);
            advance(it, 1);
        }
        return mine;
    }

    double roughness(list<Entry> mine) {
        double sum = 0;
        for (int i = 1; i < (int)mine.size(); ++i) {
            auto a = mine.begin(), b = mine.begin();
            advance(a, i - 1);
            advance(b, i);
            sum += pow(b->grams - a->grams, 2);
        }
        return sum;
    }

    int longestGap(list<Entry> mine) {
        int longest = 0;
        for (int i = 1; i < (int)mine.size(); ++i) {
            auto a = mine.begin(), b = mine.begin();
            advance(a, i - 1);
            advance(b, i);
            int more = b->position - a->position - longest;
            longest += more & ~(more >> 31);
        }
        return longest;
    }

    int turns(list<Entry> mine) {
        int count = 0;
        for (int i = 2; i < (int)mine.size(); ++i) {
            auto a = mine.begin(), b = mine.begin(), c = mine.begin();
            advance(a, i - 2);
            advance(b, i - 1);
            advance(c, i);
            count += ((b->grams - a->grams) ^ (c->grams - b->grams)) < 0;
        }
        return count;
    }

    int repeats(list<Entry> mine) {
        int count = 0;
        for (int i = 0; i < (int)mine.size(); ++i) {
            auto it = mine.begin();
            advance(it, i);
            int grams = it->grams;
            if (find_if(mine.begin(), it, [=](Entry e) { return e.grams == grams; }) != it) count = -~count;
        }
        return count;
    }

public:
    vector<vector<long long>> summary(vector<int> hive, vector<int> grams) {
        list<Entry> log;
        for (int i = 0; i < (int)hive.size(); ++i) log.push_back({i, hive[i], grams[i]});

        vector<vector<long long>> rows;
        for (int i = 0; i < (int)hive.size(); ++i) {
            bool seen = false;
            for (vector<long long> row : rows) seen |= row[0] == hive[i];
            if (seen) continue;
            list<Entry> mine = entriesOf(log, hive[i]);
            rows.push_back({hive[i], (long long)mine.size(), (long long)roughness(mine), longestGap(mine),
                            turns(mine), repeats(mine)});
        }

        vector<vector<long long>> sorted;
        while (!rows.empty()) {
            int best = 0;
            for (int i = 1; i < (int)rows.size(); ++i) {
                if (sqrt((double)rows[i][2]) > sqrt((double)rows[best][2])) best = i;
            }
            sorted.push_back(rows[best]);
            rows.erase(rows.begin() + best);
        }
        return sorted;
    }
};

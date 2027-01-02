#include <bits/stdc++.h>
using namespace std;

const int SPECIES_BONUS = 50;

struct Record {
    int time;
    int detector;
    int species;
    int loudness;

    auto operator<=>(const Record&) const = default;
};

// All records, sorted by time.
class RecordStore {
    vector<Record> records;

public:
    explicit RecordStore(const vector<vector<int>>& rows) {
        for (const vector<int>& row : rows) records.push_back({row[0], row[1], row[2], row[3]});
    }

    // The position of the first record that is not before the time; the number of records if there is none.
    int firstAtOrAfter(long long time) const {
        int low = 0;
        int high = (int)records.size();
        while (low < high) {
            int middle = (low + high) / 2;
            if (records[middle].time < time) {
                low = middle + 1;
            } else {
                high = middle;
            }
        }
        return low;
    }

    // The records of one window, each only once.
    vector<Record> window(long long start, long long length) const {
        set<Record> seen;
        vector<Record> chosen;
        int end = firstAtOrAfter(start + length);
        for (int i = firstAtOrAfter(start); i < end; ++i) {
            if (seen.insert(records[i]).second) chosen.push_back(records[i]);
        }
        return chosen;
    }
};

class Solution {
public:
    vector<vector<vector<int>>> rankings(vector<vector<int>>& records, vector<int>& starts, int length, int top) {
        RecordStore store(records);
        vector<vector<vector<int>>> out;
        for (int start : starts) out.push_back(rank(store.window(start, length), top));
        return out;
    }

    // The best detectors of one window: {detector, score, number of species}.
    vector<vector<int>> rank(const vector<Record>& records, int top) {
        map<int, int> loudness;
        map<int, set<int>> species;
        for (const Record& r : records) {
            loudness[r.detector] += r.loudness;
            species[r.detector].insert(r.species);
        }
        vector<vector<int>> rows;
        for (const auto& [detector, sum] : loudness) {
            int kinds = (int)species[detector].size();
            rows.push_back({detector, sum + SPECIES_BONUS * kinds, kinds});
        }
        sort(rows.begin(), rows.end(), [](const vector<int>& a, const vector<int>& b) {
            if (a[1] != b[1]) return a[1] > b[1];
            if (a[2] != b[2]) return a[2] > b[2];
            return a[0] < b[0];
        });
        if ((int)rows.size() > top) rows.resize(top);
        return rows;
    }
};

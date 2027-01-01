#include <bits/stdc++.h>
using namespace std;

class FilmShelf {
    struct Films {  // by year, then by place in the text
        vector<int> years;
        vector<string> titles;

        void add(int year, const string& title) {
            years.push_back(year);
            titles.push_back(title);
        }

        vector<string> between(int first, int last) const {
            auto from = lower_bound(years.begin(), years.end(), first) - years.begin();
            auto to = upper_bound(years.begin(), years.end(), last) - years.begin();
            return vector<string>(titles.begin() + from, titles.begin() + to);
        }
    };

    Films all;
    unordered_map<string, Films> byGenre;

    static vector<string> fieldsOf(const string& line) {
        vector<string> fields(1);
        bool quoted = false;
        for (size_t i = 0; i < line.size(); i++) {
            if (line[i] == '"') {
                if (quoted && i + 1 < line.size() && line[i + 1] == '"') fields.back() += line[++i];
                else quoted = !quoted;
            } else if (line[i] == ',' && !quoted) {
                fields.emplace_back();
            } else {
                fields.back() += line[i];
            }
        }
        return fields;
    }

    static bool isYear(const string& s) {
        return s.size() == 4 && all_of(s.begin(), s.end(), [](char c) { return '0' <= c && c <= '9'; });
    }

public:
    FilmShelf(string csv) {
        struct Row {
            int year;
            string title, genre;
        };
        vector<Row> rows;
        stringstream text(csv);
        string line;
        getline(text, line);  // the header
        while (getline(text, line)) {
            vector<string> f = fieldsOf(line);
            if (f.size() == 3 && !f[0].empty() && isYear(f[1])) rows.push_back({stoi(f[1]), f[0], f[2]});
        }
        stable_sort(rows.begin(), rows.end(), [](const Row& a, const Row& b) { return a.year < b.year; });
        for (auto& r : rows) {
            all.add(r.year, r.title);
            byGenre[r.genre].add(r.year, r.title);
        }
    }

    vector<string> between(int first, int last) { return all.between(first, last); }

    vector<string> betweenInGenre(string genre, int first, int last) {
        auto it = byGenre.find(genre);
        return it == byGenre.end() ? vector<string>() : it->second.between(first, last);
    }
};

#include <bits/stdc++.h>
using namespace std;

class Table {
    unordered_map<string, int> columnAt;
    unordered_map<int, vector<string>> rows;
    vector<unordered_map<string, unordered_set<int>>> index;  // per column: value -> row ids

    static bool holds(const string& cell, char op, const string& value) {
        switch (op) {
            case '=': return cell == value;
            case '!': return cell != value;
            case '<': return cell < value;
            default: return cell > value;
        }
    }

public:
    Table(vector<string>& columns) : index(columns.size()) {
        for (size_t i = 0; i < columns.size(); i++) columnAt[columns[i]] = i;
    }

    void set(int row, string column, string value) {
        auto [it, added] = rows.try_emplace(row, index.size());
        if (added)
            for (auto& values : index) values[""].insert(row);
        int c = columnAt[column];
        string& cell = it->second[c];
        index[c][cell].erase(row);
        index[c][value].insert(row);
        cell = value;
    }

    vector<int> select(vector<vector<string>>& conditions, string orderBy, bool descending) {
        const unordered_set<int>* fewest = nullptr;
        for (auto& cond : conditions) {
            if (cond[1] != "=") continue;
            auto& values = index[columnAt[cond[0]]];
            auto it = values.find(cond[2]);
            if (it == values.end()) return {};
            if (!fewest || it->second.size() < fewest->size()) fewest = &it->second;
        }

        int by = columnAt[orderBy];
        vector<pair<const string*, int>> found;
        auto consider = [&](int id, const vector<string>& cells) {
            for (auto& cond : conditions)
                if (!holds(cells[columnAt[cond[0]]], cond[1][0], cond[2])) return;
            found.push_back({&cells[by], id});
        };
        if (fewest) {
            for (int id : *fewest) consider(id, rows[id]);
        } else {
            for (auto& [id, cells] : rows) consider(id, cells);
        }

        sort(found.begin(), found.end(), [&](auto& a, auto& b) {
            int order = a.first->compare(*b.first);
            if (order == 0) return a.second < b.second;
            return descending ? order > 0 : order < 0;
        });
        vector<int> ids;
        for (auto& f : found) ids.push_back(f.second);
        return ids;
    }
};

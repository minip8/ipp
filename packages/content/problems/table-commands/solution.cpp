#include <bits/stdc++.h>
using namespace std;

class Solution {
    struct Table {
        unordered_map<string, int> columns;  // name -> position
        vector<vector<int>> rows;
    };
    struct Condition {
        int at;
        string op;
        int value;
    };
    unordered_map<string, Table> tables;

    static optional<int> number(const string& word) {
        size_t start = word[0] == '-';
        if (start == word.size()) return nullopt;
        for (size_t i = start; i < word.size(); i++)
            if (word[i] < '0' || word[i] > '9') return nullopt;
        return stoi(word);
    }

    static bool holds(int a, const string& op, int b) {
        if (op == "=") return a == b;
        if (op == "!=") return a != b;
        if (op == "<") return a < b;
        if (op == "<=") return a <= b;
        if (op == ">") return a > b;
        return a >= b;
    }

    void create(const vector<string>& words) {
        if (tables.count(words[1]) || words.size() == 2) return;
        Table table;
        for (size_t i = 2; i < words.size(); i++)
            if (!table.columns.emplace(words[i], (int)i - 2).second) return;
        tables[words[1]] = move(table);
    }

    void insert(const vector<string>& words) {
        auto it = tables.find(words[1]);
        if (it == tables.end() || words.size() - 2 != it->second.columns.size()) return;
        vector<int> row;
        for (size_t i = 2; i < words.size(); i++) {
            auto value = number(words[i]);
            if (!value) return;
            row.push_back(*value);
        }
        it->second.rows.push_back(move(row));
    }

    static optional<vector<Condition>> parse(const Table& table, const vector<string>& words) {
        static const set<string> ops = {"=", "!=", "<", "<=", ">", ">="};
        if ((words.size() - 2) % 4) return nullopt;
        vector<Condition> out;
        for (size_t i = 2; i < words.size(); i += 4) {
            auto column = table.columns.find(words[i + 1]);
            auto value = number(words[i + 3]);
            if (words[i] != (i == 2 ? "where" : "and") || column == table.columns.end() || !ops.count(words[i + 2]) || !value)
                return nullopt;
            out.push_back({column->second, words[i + 2], *value});
        }
        return out;
    }

    vector<vector<int>> select(const vector<string>& words) {
        auto it = tables.find(words[1]);
        if (it == tables.end()) return {};
        auto conditions = parse(it->second, words);
        if (!conditions) return {};
        vector<vector<int>> out;
        for (auto& row : it->second.rows) {
            bool keep = true;
            for (auto& c : *conditions) keep = keep && holds(row[c.at], c.op, c.value);
            if (keep) out.push_back(row);
        }
        return out;
    }

public:
    vector<vector<vector<int>>> run(vector<vector<string>>& commands) {
        vector<vector<vector<int>>> out;
        for (auto& words : commands) {
            if (words[0] == "create") create(words);
            else if (words[0] == "insert") insert(words);
            else out.push_back(select(words));
        }
        return out;
    }
};

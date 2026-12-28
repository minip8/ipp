#include <bits/stdc++.h>
using namespace std;

class Sheet {
    struct Cell {
        long long value = 0, constant = 0;
        vector<string> inputs;  // a cell used twice is listed twice
        unordered_set<string> usedBy;
    };
    unordered_map<string, Cell> cells;

    // Appends the cell and everything that depends on it, dependents first.
    void collect(const string& name, unordered_set<string>& seen, vector<string>& order) {
        if (!seen.insert(name).second) return;
        for (auto& user : cells[name].usedBy) collect(user, seen, order);
        order.push_back(name);
    }

    bool write(const string& name, long long constant, vector<string> inputs) {
        unordered_set<string> affected;
        vector<string> order;
        collect(name, affected, order);
        for (auto& input : inputs)
            if (affected.count(input)) return false;

        for (auto& input : cells[name].inputs) cells[input].usedBy.erase(name);
        for (auto& input : inputs) cells[input].usedBy.insert(name);
        cells[name].constant = constant;
        cells[name].inputs = move(inputs);

        for (auto it = order.rbegin(); it != order.rend(); ++it) {
            Cell& cell = cells[*it];
            cell.value = cell.constant;
            for (auto& input : cell.inputs) cell.value += cells.at(input).value;
        }
        return true;
    }

public:
    Sheet() {}

    void setNumber(string cell, int value) { write(cell, value, {}); }

    bool setFormula(string cell, vector<string>& terms) {
        long long constant = 0;
        vector<string> inputs;
        for (auto& term : terms) {
            if (isalpha((unsigned char)term[0])) inputs.push_back(term);
            else constant += stoll(term);
        }
        return write(cell, constant, inputs);
    }

    long long get(string cell) {
        auto it = cells.find(cell);
        return it == cells.end() ? 0 : it->second.value;
    }
};

#include <bits/stdc++.h>
using namespace std;

using Row = vector<int>;
// Starts a pass over a table. The function that it returns gives the rows one by one, then nullptr.
using Table = function<function<const Row*()>()>;

class Query {
    struct Step {
        function<bool(const Row&)> test;   // set for where
        function<Row(const Row&)> change;  // set for select
    };
    Table table;
    vector<Step> steps;

    Query with(Step step) const {
        Query next = *this;
        next.steps.push_back(move(step));
        return next;
    }

    // Takes the row through the steps. Returns false if it was dropped on the way.
    bool pass(Row& row) const {
        for (const Step& step : steps) {
            if (step.change) row = step.change(row);
            else if (!step.test(row)) return false;
        }
        return true;
    }

    template <class Visit>
    void run(Visit visit) const {
        auto next = table();
        while (const Row* source = next()) {
            Row row = *source;
            if (pass(row)) visit(row);
        }
    }

public:
    explicit Query(Table table) : table(move(table)) {}

    Query where(function<bool(const Row&)> test) const { return with({move(test), nullptr}); }

    Query select(function<Row(const Row&)> change) const { return with({nullptr, move(change)}); }

    // A map from keyOf(row) to valueOf(row).
    map<int, int> mapping(function<int(const Row&)> keyOf, function<int(const Row&)> valueOf) const {
        map<int, int> result;
        run([&](const Row& row) { result[keyOf(row)] = valueOf(row); });
        return result;
    }

    // result = step(result, row) for every row, beginning with start.
    template <class Result, class Fn>
    Result fold(Result start, Fn step) const {
        Result result = move(start);
        run([&](const Row& row) { result = step(move(result), row); });
        return result;
    }

    // ---- to do ----

    Query limit(int n) const {
        return *this;
    }

    map<int, vector<int>> group(function<int(const Row&)> keyOf, function<int(const Row&)> valueOf) const {
        return {};
    }
};

// ---- to do: rows are [order, customer, amount, cancelled] ----

map<int, long long> totals(const Query& orders) {
    return {};
}

vector<int> cancelled(const Query& orders, int n) {
    return {};
}

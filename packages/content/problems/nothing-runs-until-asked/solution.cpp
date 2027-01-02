#include <bits/stdc++.h>
using namespace std;

using Row = vector<int>;
// Starts a pass over a table. The function that it returns gives the rows one by one, then nullptr.
using Table = function<function<const Row*()>()>;

class Query {
    struct Step {
        function<bool(const Row&)> test;   // set for where
        function<Row(const Row&)> change;  // set for select
        int limit = 0;                     // for limit, which has neither
    };
    Table table;
    vector<Step> steps;

    Query with(Step step) const {
        Query next = *this;
        next.steps.push_back(move(step));
        return next;
    }

    // Takes the row through the steps. Returns false if it was dropped on the way. left holds, for
    // each limit step, how many rows may still pass; done is set when one of them reaches 0.
    bool pass(Row& row, vector<int>& left, bool& done) const {
        for (size_t i = 0; i < steps.size(); i++) {
            const Step& step = steps[i];
            if (step.change) row = step.change(row);
            else if (step.test) {
                if (!step.test(row)) return false;
            } else if (--left[i] == 0) done = true;
        }
        return true;
    }

    template <class Visit>
    void run(Visit visit) const {
        vector<int> left;
        bool done = false;
        for (const Step& step : steps) {
            left.push_back(step.limit);
            if (!step.test && !step.change && step.limit == 0) done = true;
        }
        if (done) return;
        auto next = table();
        while (!done) {
            const Row* source = next();
            if (!source) return;
            Row row = *source;
            if (pass(row, left, done)) visit(row);
        }
    }

public:
    explicit Query(Table table) : table(move(table)) {}

    Query where(function<bool(const Row&)> test) const { return with({move(test), nullptr, 0}); }

    Query select(function<Row(const Row&)> change) const { return with({nullptr, move(change), 0}); }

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

    Query limit(int n) const { return with({nullptr, nullptr, n}); }

    map<int, vector<int>> group(function<int(const Row&)> keyOf, function<int(const Row&)> valueOf) const {
        return fold(map<int, vector<int>>{}, [&](map<int, vector<int>> groups, const Row& row) {
            groups[keyOf(row)].push_back(valueOf(row));
            return groups;
        });
    }
};

map<int, long long> totals(const Query& orders) {
    return orders.where([](const Row& row) { return row[3] == 0; })
        .fold(map<int, long long>{}, [](map<int, long long> sums, const Row& row) {
            sums[row[1]] += row[2];
            return sums;
        });
}

vector<int> cancelled(const Query& orders, int n) {
    return orders.where([](const Row& row) { return row[3] == 1; })
        .limit(n)
        .fold(vector<int>{}, [](vector<int> found, const Row& row) {
            found.push_back(row[0]);
            return found;
        });
}

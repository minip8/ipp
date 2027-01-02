// interview++ test harness for "nothing-runs-until-asked". Appended after the candidate's code in
// judged runs. Keeps the candidate's queries by number, and counts passes, rows and calls.
#include <memory>
#include <sstream>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

class QueryCheck {
    struct Work {
        int passes = 0, read = 0, calls = 0;
    };
    std::shared_ptr<Work> work_ = std::make_shared<Work>();
    std::vector<::Query> queries_;

public:
    QueryCheck(std::vector<std::vector<int>>& rows, int times) {
        auto data = std::make_shared<const std::vector<std::vector<int>>>(rows);
        queries_.push_back(::Query([data, times, work = work_] {
            return [data, times, work, i = std::size_t{0}, round = 0, fresh = true]() mutable -> const std::vector<int>* {
                work->passes += std::exchange(fresh, false);
                if (i == data->size()) {
                    i = 0;
                    ++round;
                }
                if (round >= times) return nullptr;
                ++work->read;
                return &(*data)[i++];
            };
        }));
    }

    int step(int id, std::string text) {
        const ::Query from = queries_.at(static_cast<std::size_t>(id));
        std::istringstream in(text);
        std::string kind;
        in >> kind;
        if (kind == "limit") {
            int n = 0;
            in >> n;
            queries_.push_back(from.limit(n));
        } else if (kind == "where") {
            std::size_t column = 0;
            char op = 0;
            int x = 0;
            in >> column >> op >> x;
            queries_.push_back(from.where([=, work = work_](const std::vector<int>& row) {
                ++work->calls;
                const int v = row.at(column);
                return op == '<' ? v < x : op == '>' ? v > x : v == x;
            }));
        } else {
            std::vector<std::size_t> columns;
            for (std::size_t c = 0; in >> c;) columns.push_back(c);
            queries_.push_back(from.select([=, work = work_](const std::vector<int>& row) {
                ++work->calls;
                std::vector<int> out;
                for (std::size_t c : columns) out.push_back(row.at(c));
                return out;
            }));
        }
        return static_cast<int>(queries_.size()) - 1;
    }

    std::vector<std::vector<int>> rows(int id) const {
        return queries_.at(static_cast<std::size_t>(id))
            .fold(std::vector<std::vector<int>>{}, [](std::vector<std::vector<int>> all, const std::vector<int>& row) {
                all.push_back(row);
                return all;
            });
    }

    std::vector<std::vector<int>> group(int id, int keyColumn, int valueColumn) const {
        std::vector<std::vector<int>> out;
        const auto k = static_cast<std::size_t>(keyColumn), v = static_cast<std::size_t>(valueColumn);
        for (const auto& [key, values] : queries_.at(static_cast<std::size_t>(id))
                                             .group([k](const std::vector<int>& row) { return row.at(k); },
                                                    [v](const std::vector<int>& row) { return row.at(v); })) {
            out.push_back({key});
            out.back().insert(out.back().end(), values.begin(), values.end());
        }
        return out;
    }

    std::vector<std::vector<long long>> totals(int id) const {
        std::vector<std::vector<long long>> out;
        for (const auto& [customer, sum] : ::totals(queries_.at(static_cast<std::size_t>(id)))) out.push_back({customer, sum});
        return out;
    }

    std::vector<int> cancelled(int id, int n) const { return ::cancelled(queries_.at(static_cast<std::size_t>(id)), n); }

    std::vector<int> work() {
        const Work w = *work_;
        *work_ = Work{};
        return {w.passes, w.read, w.calls};
    }
};

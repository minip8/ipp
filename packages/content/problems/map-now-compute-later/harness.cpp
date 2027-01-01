// interview++ test harness for "map-now-compute-later". Appended after the candidate's code in
// judged runs. Keeps the candidate's arrays by number and counts calls to the mapped functions.
// The arrays are never deleted: children point to parents, and who owns what is the candidate's
// choice.
#include <algorithm>
#include <functional>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

class DeferredArrayCheck {
    std::vector<::DeferredArray*> arrays_;
    std::shared_ptr<int> calls_ = std::make_shared<int>(0);

    std::function<int(int)> fn(const std::string& op, int x) const {
        const int kind = op == "add" ? 0 : op == "mul" ? 1 : op == "min" ? 2 : 3;
        return [kind, x, calls = calls_](int v) {
            ++*calls;
            if (kind == 0) return v + x;
            if (kind == 1) return v * x;
            return kind == 2 ? std::min(v, x) : std::max(v, x);
        };
    }

public:
    DeferredArrayCheck(std::vector<int>& values) { arrays_.push_back(new ::DeferredArray(values)); }

    int map(int id, std::string op, int x) { return mapMany(id, op, x, 1); }

    int mapMany(int id, std::string op, int x, int times) {
        ::DeferredArray* array = arrays_.at(id);
        for (int i = 0; i < times; i++) {
            array = array->map(fn(op, x));
            if (array == nullptr) throw std::runtime_error("map() returned a null pointer");
        }
        arrays_.push_back(array);
        return static_cast<int>(arrays_.size()) - 1;
    }

    int find(int id, int value) { return arrays_.at(id)->find(value); }

    int calls() const { return *calls_; }
};

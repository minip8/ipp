// interview++ test harness for "after-the-power-cut". Appended after the candidate's code in judged runs.
// Runs the candidate's store on a simulated disk whose power can fail at any call, and returns what it found.
#include <algorithm>
#include <map>
#include <memory>
#include <optional>
#include <set>
#include <stdexcept>
#include <string>
#include <vector>

struct IppPowerCut {};

class IppDisk : public ::Disk {
    struct File {
        std::string data;
        std::size_t durable = 0;
    };
    std::map<std::string, File> files_;
    long long left_ = -1;  // changing calls until the power fails; -1: it does not
    bool dark_ = false;    // after the power cut the calls of a store that is being destroyed do nothing

    bool fails() {
        if (left_ < 0) return false;
        if (left_-- > 0) return false;
        dark_ = true;
        return true;
    }

public:
    std::string read(const std::string& name) override {
        auto it = files_.find(name);
        return dark_ || it == files_.end() ? "" : it->second.data;
    }
    void append(const std::string& name, const std::string& bytes) override {
        if (dark_) return;
        files_[name].data += bytes;
        if (fails()) throw IppPowerCut{};
    }
    void sync(const std::string& name) override {
        if (dark_) return;
        if (fails()) throw IppPowerCut{};
        auto it = files_.find(name);
        if (it != files_.end()) it->second.durable = it->second.data.size();
    }
    void rename(const std::string& oldName, const std::string& newName) override {
        if (dark_) return;
        if (!files_.count(oldName)) throw std::runtime_error("rename: there is no file \"" + oldName + "\"");
        if (fails()) throw IppPowerCut{};
        if (oldName == newName) return;
        files_[newName] = std::move(files_[oldName]);
        files_.erase(oldName);
    }
    void remove(const std::string& name) override {
        if (dark_) return;
        if (fails()) throw IppPowerCut{};
        files_.erase(name);
    }

    void failAfter(long long calls) { left_ = calls; }
    void powerOff() { dark_ = true; }
    // Each file keeps its durable bytes and the first `keep` of the others.
    void powerOn(std::size_t keep) {
        for (auto& [name, f] : files_) {
            f.data.resize(std::min(f.data.size(), f.durable + keep));
            f.durable = f.data.size();
        }
        dark_ = false;
    }
    std::size_t notDurable() const {
        std::size_t most = 0;
        for (const auto& [name, f] : files_) most = std::max(most, f.data.size() - f.durable);
        return most;
    }
    bool small(std::size_t limit) const {
        std::size_t sum = 0;
        for (const auto& [name, f] : files_) sum += f.data.size();
        return files_.size() <= 10 && sum <= limit;
    }
};

class StoreCheck {
    using Model = std::map<std::string, std::string>;
    struct Op {
        char kind;  // 'P' put, 'E' erase, 'C' power cut
        std::string key, value;
    };

    struct World {
        IppDisk disk;
        std::unique_ptr<::Store> store;

        void open() { store = std::make_unique<::Store>(disk); }
        void cut(std::size_t keep) {
            disk.powerOff();
            store.reset();
            disk.powerOn(keep);
        }
        void run(const Op& op) {
            if (op.kind == 'P') store->put(op.key, op.value);
            else if (op.kind == 'E') store->erase(op.key);
            else {
                cut(0);
                open();
            }
        }
    };

    std::unique_ptr<World> main_ = std::make_unique<World>();  // does not move: the store refers to its disk
    std::vector<Op> history_;
    Model now_;
    std::size_t live_ = 0;
    bool small_ = true;

    static void apply(Model& m, const Op& op) {
        if (op.kind == 'P') m[op.key] = op.value;
        if (op.kind == 'E') m.erase(op.key);
    }
    static std::string in(const Model& m, const std::string& key) {
        auto it = m.find(key);
        return it == m.end() ? "" : it->second;
    }

    void run(const Op& op) {
        history_.push_back(op);
        main_->run(op);
        const std::string old = in(now_, op.key);
        if (op.kind != 'C' && !old.empty()) live_ -= op.key.size() + old.size() + 20;
        if (op.kind == 'P') live_ += op.key.size() + op.value.size() + 20;
        apply(now_, op);
        if (small_ && !main_->disk.small(3 * live_ + 3000)) small_ = false;
    }

    // Opens the store after a power cut during `op`, compares, goes on writing, and compares again.
    // openCalls: the power fails again after that many calls of the opening (-1: it does not).
    static bool soundAfter(const IppDisk& dead, std::size_t keep, long long openCalls, const Op& op, Model model,
                           const std::set<std::string>& keys, bool& cutAgain) {
        World w;
        w.disk = dead;
        w.disk.powerOn(keep);
        cutAgain = false;
        if (openCalls >= 0) {
            w.disk.failAfter(openCalls);
            try {
                w.open();
            } catch (const IppPowerCut&) {
                cutAgain = true;
            }
            w.disk.failAfter(-1);
            w.cut(w.disk.notDurable() / 2);
        }
        w.open();
        Model after = model;
        apply(after, op);
        if (op.kind != 'C') {
            const std::string got = w.store->get(op.key);
            if (got == in(after, op.key)) model = after;
        }
        auto same = [&] {
            return std::all_of(keys.begin(), keys.end(), [&](const std::string& k) { return w.store->get(k) == in(model, k); });
        };
        if (!same()) return false;
        // Enough for every store to compact once more.
        for (int i = 0; i < 12; ++i) {
            const Op more{'P', "go on", std::string(400, static_cast<char>('a' + i))};
            w.run(more);
            apply(model, more);
            w.run({'C', "", ""});
            if (!same()) return false;
        }
        return true;
    }

public:
    StoreCheck() { main_->open(); }

    void put(const std::string& key, const std::string& value) { run({'P', key, value}); }
    void erase(const std::string& key) { run({'E', key, ""}); }
    std::string get(const std::string& key) { return main_->store->get(key); }
    void powerCut() { run({'C', "", ""}); }
    bool diskStaysSmall() { return small_; }

    void putMany(int count, int keys, int size) {
        for (int i = 0; i < count; ++i) {
            std::string value = std::to_string(i);
            value.resize(static_cast<std::size_t>(size), '.');
            run({'P', "k" + std::to_string(i % keys), value});
        }
    }

    int powerCutEverywhere() {
        std::set<std::string> keys{"go on"};
        for (const Op& op : history_) keys.insert(op.key);
        keys.erase("");
        int wrong = 0;
        for (long long calls = 0; calls < 5000; ++calls) {
            World w;
            w.disk.failAfter(calls);
            Model model;
            Op during{'C', "", ""};
            bool cut = false;
            try {
                w.open();
                for (const Op& op : history_) {
                    during = op;
                    w.run(op);
                    apply(model, op);
                }
            } catch (const IppPowerCut&) {
                cut = true;
            }
            if (!cut) break;
            const IppDisk dead = w.disk;
            const std::size_t all = dead.notDurable();
            bool again = false;
            for (std::size_t keep : std::set<std::size_t>{0, std::min<std::size_t>(1, all), all / 2, all - std::min<std::size_t>(1, all), all})
                wrong += soundAfter(dead, keep, -1, during, model, keys, again) ? 0 : 1;
            for (long long openCalls = 0; openCalls < 8; ++openCalls) {
                const bool ok = soundAfter(dead, all / 2, openCalls, during, model, keys, again);
                if (!again) break;
                wrong += ok ? 0 : 1;
            }
        }
        return wrong;
    }
};

// interview++ test harness for "many-pens-one-logbook". Appended after the candidate's code in judged runs.
// Gives the candidate's writer a simulated disk, starts real threads on it and returns what they observed.
#include <algorithm>
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <set>
#include <string>
#include <thread>
#include <time.h>
#include <vector>

namespace ipp_threads {
inline void nap(int ms) { std::this_thread::sleep_for(std::chrono::milliseconds(ms)); }
// Waits for what a correct solution will do, so that a slow machine cannot fail it.
template <class F>
bool waitFor(F done, int ms = 1000) {
    const auto end = std::chrono::steady_clock::now() + std::chrono::milliseconds(ms);
    while (!done()) {
        if (std::chrono::steady_clock::now() > end) return false;
        nap(1);
    }
    return true;
}
inline double cpuMs() {
    timespec t{};
    clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &t);
    return static_cast<double>(t.tv_sec) * 1e3 + static_cast<double>(t.tv_nsec) / 1e6;
}
// Whether the process uses the processor while all its threads should be asleep.
inline bool spinning() {
    nap(20);
    const double before = cpuMs();
    nap(100);
    return cpuMs() - before > 30;
}
}  // namespace ipp_threads

class IppDisk : public ::Disk {
    std::mutex m_;
    std::condition_variable opened_;
    std::string file_;
    std::size_t durable_ = 0;
    int syncs_ = 0;
    bool gate_ = true;
    int syncMs_;

public:
    explicit IppDisk(int syncMs) : syncMs_(syncMs) {}

    // In two halves, so that calls that overlap mix their bytes.
    void append(const std::string& bytes) override {
        const std::size_t half = bytes.size() / 2;
        {
            std::lock_guard<std::mutex> lock(m_);
            file_.append(bytes, 0, half);
        }
        std::this_thread::yield();
        std::lock_guard<std::mutex> lock(m_);
        file_.append(bytes, half);
    }

    void sync() override {
        std::unique_lock<std::mutex> lock(m_);
        const std::size_t covered = file_.size();
        ++syncs_;
        if (syncMs_ > 0) {
            lock.unlock();
            ipp_threads::nap(syncMs_);
            lock.lock();
        }
        opened_.wait(lock, [&] { return gate_; });
        durable_ = std::max(durable_, covered);
    }

    void setGate(bool open) {
        std::lock_guard<std::mutex> lock(m_);
        gate_ = open;
        opened_.notify_all();
    }
    std::string file() {
        std::lock_guard<std::mutex> lock(m_);
        return file_;
    }
    std::size_t durable() {
        std::lock_guard<std::mutex> lock(m_);
        return durable_;
    }
    int syncs() {
        std::lock_guard<std::mutex> lock(m_);
        return syncs_;
    }
};

class LogCheck {
    int syncs_ = 0, pushes_ = 0;

    // All byte values occur, newlines and zeros among them.
    static std::string filler(int seed, int size) {
        std::string s;
        for (int j = 0; j < size; ++j) s += static_cast<char>((seed * 31 + j * 7) % 256);
        return s;
    }
    static std::string record(int id) {
        return std::string{static_cast<char>(id % 256), static_cast<char>(id / 256)} + filler(id, id * 7 % 60);
    }
    static int idOf(const std::string& r, int total) {
        if (r.size() < 2) return -1;
        const int id = static_cast<unsigned char>(r[0]) + 256 * static_cast<unsigned char>(r[1]);
        return id < total && r == record(id) ? id : -1;
    }

    struct Written {
        std::vector<std::string> records;
        std::string file;
        std::size_t lastStart = 0;
    };
    static Written write(const std::vector<int>& sizes) {
        Written w;
        IppDisk disk(0);
        ::LogWriter writer(disk);
        for (std::size_t i = 0; i < sizes.size(); ++i) {
            w.lastStart = disk.file().size();
            w.records.push_back(filler(static_cast<int>(i), sizes[i]));
            writer.push(w.records.back());
        }
        w.file = disk.file();
        return w;
    }
    static int found(const Written& w, const std::string& file) {
        const std::vector<std::string> got = ::LogWriter::recover(file);
        if (got.size() > w.records.size() || !std::equal(got.begin(), got.end(), w.records.begin())) return -1;
        return static_cast<int>(got.size());
    }
    template <class F>
    static std::vector<int> spoilt(const std::vector<int>& sizes, F spoil) {
        const Written w = write(sizes);
        int least = 1 << 30, most = -1;
        for (std::size_t at = w.lastStart; at < w.file.size(); ++at) {
            std::string file = w.file;
            spoil(file, at);
            if (file == w.file) continue;
            const int n = found(w, file);
            least = std::min(least, n);
            most = std::max(most, n);
        }
        return {least == 1 << 30 ? -1 : least, most};
    }

public:
    int recoverWhole(std::vector<int>& sizes) {
        const Written w = write(sizes);
        return found(w, w.file);
    }
    std::vector<int> recoverCut(std::vector<int>& sizes) {
        return spoilt(sizes, [](std::string& file, std::size_t at) { file.resize(at); });
    }
    std::vector<int> recoverZeros(std::vector<int>& sizes) {
        return spoilt(sizes, [](std::string& file, std::size_t at) { std::fill(file.begin() + static_cast<std::ptrdiff_t>(at), file.end(), '\0'); });
    }
    std::vector<int> recoverDamaged(std::vector<int>& sizes) {
        return spoilt(sizes, [](std::string& file, std::size_t at) { file[at] = static_cast<char>(file[at] ^ 0x5a); });
    }

    std::vector<int> pushAll(int threads, int each) {
        const int total = threads * each;
        IppDisk disk(3);
        std::vector<std::size_t> durableThen(static_cast<std::size_t>(total));
        {
            ::LogWriter writer(disk);
            std::vector<std::thread> all;
            for (int t = 0; t < threads; ++t)
                all.emplace_back([&, t] {
                    for (int i = 0; i < each; ++i) {
                        writer.push(record(t * each + i));
                        durableThen[static_cast<std::size_t>(t * each + i)] = disk.durable();
                    }
                });
            for (auto& t : all) t.join();
        }
        syncs_ = disk.syncs();
        pushes_ = total;
        const std::string file = disk.file();
        std::set<int> seen;
        std::vector<int> last(static_cast<std::size_t>(threads), -1);
        int again = 0, late = 0;
        for (const std::string& r : ::LogWriter::recover(file)) {
            const int id = idOf(r, total);
            if (id < 0) continue;
            if (!seen.insert(id).second) ++again;
            int& l = last[static_cast<std::size_t>(id / each)];
            if (id < l) ++late;
            l = std::max(l, id);
        }
        std::map<std::size_t, std::vector<int>> byLength;
        for (int id = 0; id < total; ++id) byLength[durableThen[static_cast<std::size_t>(id)]].push_back(id);
        int notDurable = 0;
        for (const auto& [length, ids] : byLength) {
            std::set<int> there;
            for (const std::string& r : ::LogWriter::recover(file.substr(0, length))) there.insert(idOf(r, total));
            for (int id : ids) notDurable += there.count(id) ? 0 : 1;
        }
        return {static_cast<int>(seen.size()), again, late, notDurable};
    }

    bool fewSyncs() { return syncs_ * 2 <= pushes_; }

    bool spinsWhileSyncing(int threads) {
        IppDisk disk(0);
        ::LogWriter writer(disk);
        disk.setGate(false);
        std::vector<std::thread> all;
        for (int t = 0; t < threads; ++t) all.emplace_back([&, t] { writer.push(record(t)); });
        ipp_threads::waitFor([&] { return disk.syncs() > 0; });
        const bool spins = ipp_threads::spinning();
        disk.setGate(true);
        for (auto& t : all) t.join();
        return spins;
    }
};

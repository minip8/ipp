// interview++ test harness for "parcels-off-the-wire". Appended after the candidate's code in judged
// runs. The buffer ends where a page without access begins, so reading behind it stops the program.
#include <cstddef>
#include <cstring>
#include <deque>
#include <list>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <sys/mman.h>
#include <unistd.h>
#include <utility>
#include <vector>

namespace ipp_wire {
class GuardedBuffer {
    unsigned char* base_;
    std::size_t page_, room_, size_;

public:
    explicit GuardedBuffer(const std::vector<unsigned char>& bytes)
        : page_(static_cast<std::size_t>(sysconf(_SC_PAGESIZE))), room_((bytes.size() / page_ + 1) * page_), size_(bytes.size()) {
        void* p = mmap(nullptr, room_ + page_, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
        if (p == MAP_FAILED) throw std::runtime_error("the test could not get memory");
        base_ = static_cast<unsigned char*>(p);
        mprotect(base_ + room_, page_, PROT_NONE);
        if (size_) std::memcpy(base_ + room_ - size_, bytes.data(), size_);
    }
    ~GuardedBuffer() { munmap(base_, room_ + page_); }
    GuardedBuffer(const GuardedBuffer&) = delete;
    GuardedBuffer& operator=(const GuardedBuffer&) = delete;
    const unsigned char* data() const { return base_ + room_ - size_; }
};

class Window {
    std::vector<unsigned char> bytes_;

public:
    explicit Window(const std::vector<int>& v) {
        for (int x : v) bytes_.push_back(static_cast<unsigned char>(x));
    }
    const unsigned char* begin() const { return bytes_.data(); }
    const unsigned char* end() const { return bytes_.data() + bytes_.size(); }
};

class Ledger {
    std::list<std::pair<std::string, std::pair<int, bool>>> entries_;

public:
    using key_type = std::string;
    using mapped_type = std::pair<int, bool>;
    void add(const std::string& name, int amount) { entries_.push_back({name, {amount, amount >= 0}}); }
    auto begin() const { return entries_.begin(); }
    auto end() const { return entries_.end(); }
};

inline std::string toHex(const std::vector<unsigned char>& bytes) {
    std::string out;
    for (unsigned char b : bytes) {
        out += "0123456789abcdef"[b >> 4];
        out += "0123456789abcdef"[b & 15];
    }
    return out;
}
}  // namespace ipp_wire

class WireCheck {
public:
    std::vector<std::string> parse(std::string hex) {
        std::vector<unsigned char> bytes;
        for (std::size_t i = 0; i + 1 < hex.size(); i += 2)
            bytes.push_back(static_cast<unsigned char>(std::stoi(hex.substr(i, 2), nullptr, 16)));
        const ipp_wire::GuardedBuffer buffer(bytes);
        const ::Parsed got = ::parseRecords(buffer.data(), bytes.size());
        const char* name = got.status == ::Status::Ok ? "Ok" : got.status == ::Status::Truncated ? "Truncated" : "TooLong";
        std::vector<std::string> out{std::string(name) + " " + std::to_string(got.used)};
        for (const ::Record& r : got.records) out.push_back(std::to_string(r.kind) + " " + ipp_wire::toHex(r.payload));
        return out;
    }
    std::vector<std::string> single(int number, std::string text) { return {::render(number), ::render(text)}; }
    std::string numbers(std::vector<int> values) { return ::render(values); }
    std::string flags(std::vector<int> values) {
        std::vector<bool> v;
        for (int x : values) v.push_back(x != 0);
        return ::render(v);
    }
    std::string letters(std::string text) { return ::render(std::list<char>(text.begin(), text.end())); }
    std::string words(std::vector<std::string> words) { return ::render(std::set<std::string>(words.begin(), words.end())); }
    std::string grid(std::vector<std::vector<int>> rows) {
        std::vector<std::deque<long long>> g;
        for (const auto& row : rows) g.emplace_back(row.begin(), row.end());
        return ::render(g);
    }
    std::string window(std::vector<int> values) { return ::render(ipp_wire::Window(values)); }
    std::string positions(std::vector<std::string> words) {
        std::map<std::string, std::vector<std::size_t>> m;
        for (std::size_t i = 0; i < words.size(); ++i) m[words[i]].push_back(i);
        return ::render(m);
    }
    std::string pairs(std::vector<int> numbers, std::vector<std::string> names) {
        std::vector<std::pair<int, std::string>> v;
        for (std::size_t i = 0; i < numbers.size(); ++i) v.emplace_back(numbers[i], names.at(i));
        return ::render(v);
    }
    std::string ledger(std::vector<std::string> names, std::vector<int> amounts) {
        ipp_wire::Ledger l;
        for (std::size_t i = 0; i < names.size(); ++i) l.add(names[i], amounts.at(i));
        return ::render(l);
    }
};

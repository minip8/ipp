// interview++ test harness for "copy-onto-itself". Appended after the candidate's code in judged runs.
// Runs copyBytes and moveBytes inside a buffer with guard bytes on both sides.
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

class CopyCheck {
    using Bytes = std::vector<unsigned char>;
    using Function = void* (*)(void*, const void*, std::size_t);
    static constexpr std::size_t kGuard = 64;
    static constexpr unsigned char kGuardByte = 0xE7;

    static Bytes guarded(std::size_t n) { return Bytes(n + 2 * kGuard, kGuardByte); }
    static unsigned char filler(std::size_t i) { return static_cast<unsigned char>(i * 37 + i / 251 + 11); }

    static std::string run(Function f, const std::string& text, int to, int from, int n) {
        Bytes b = guarded(text.size());
        for (std::size_t i = 0; i < text.size(); ++i) b[kGuard + i] = static_cast<unsigned char>(text[i]);
        f(b.data() + kGuard + to, b.data() + kGuard + from, static_cast<std::size_t>(n));
        std::string out;
        bool outside = false;
        for (std::size_t i = 0; i < b.size(); ++i) {
            if (i >= kGuard && i < kGuard + text.size()) out += printable(b[i]);
            else outside = outside || b[i] != kGuardByte;
        }
        return outside ? out + " (wrote outside)" : out;
    }
    static char printable(unsigned char c) { return c >= 32 && c < 127 ? static_cast<char>(c) : '?'; }

    // The number of wrong bytes, guards included.
    static int wrong(Function f, std::size_t size, std::size_t to, std::size_t from, std::size_t n) {
        Bytes b = guarded(size);
        for (std::size_t i = 0; i < size; ++i) b[kGuard + i] = filler(i);
        f(b.data() + kGuard + to, b.data() + kGuard + from, n);
        int bad = 0;
        for (std::size_t i = 0; i < b.size(); ++i) {
            unsigned char want = kGuardByte;
            if (i >= kGuard && i < kGuard + size) {
                const std::size_t at = i - kGuard;
                want = filler(at >= to && at < to + n ? at - to + from : at);
            }
            if (b[i] != want) ++bad;
        }
        return bad;
    }
    static std::vector<int> firstWrong(Function f, int maxOffset, int maxN, bool overlaps) {
        const std::size_t size = static_cast<std::size_t>(maxOffset + maxN);
        for (int to = 0; to <= maxOffset; ++to)
            for (int from = 0; from <= maxOffset; ++from)
                for (int n = 0; n <= maxN; ++n) {
                    if (!overlaps && n > std::max(to - from, from - to)) break;
                    if (wrong(f, size, static_cast<std::size_t>(to), static_cast<std::size_t>(from), static_cast<std::size_t>(n)))
                        return {to, from, n};
                }
        return {};
    }

public:
    std::string copy(std::string text, int to, int from, int n) { return run(::copyBytes, text, to, from, n); }
    std::string move(std::string text, int to, int from, int n) { return run(::moveBytes, text, to, from, n); }
    std::vector<int> returned(int to, int from, int n) {
        std::vector<int> out;
        for (Function f : {::copyBytes, ::moveBytes}) {
            const int size = std::max(to, from) + n;
            Bytes b = guarded(static_cast<std::size_t>(size));
            unsigned char* start = b.data() + kGuard;
            const auto got = reinterpret_cast<std::uintptr_t>(f(start + to, start + from, static_cast<std::size_t>(n)));
            const auto base = reinterpret_cast<std::uintptr_t>(start);
            out.push_back(got >= base && got - base <= static_cast<std::uintptr_t>(size) ? static_cast<int>(got - base) : -1);
        }
        return out;
    }
    std::vector<bool> nullAndZero() {
        return {::copyBytes(nullptr, nullptr, 0) == nullptr, ::moveBytes(nullptr, nullptr, 0) == nullptr};
    }
    std::vector<int> firstWrongCopy(int maxOffset, int maxN) { return firstWrong(::copyBytes, maxOffset, maxN, false); }
    std::vector<int> firstWrongMove(int maxOffset, int maxN) { return firstWrong(::moveBytes, maxOffset, maxN, true); }
    int wrongBytesInLargeMove(int to, int from, int n) {
        return wrong(::moveBytes, static_cast<std::size_t>(std::max(to, from) + n), static_cast<std::size_t>(to),
                     static_cast<std::size_t>(from), static_cast<std::size_t>(n));
    }
};

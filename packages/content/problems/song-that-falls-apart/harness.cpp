// interview++ test harness for "song-that-falls-apart". Appended after the candidate's code in judged
// runs. Replaces operator new and delete. A block which the candidate's code frees is overwritten but
// kept, so that a second delete is counted and a use after free gives wrong notes instead of a crash.
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <new>
#include <vector>

namespace ipp_heap {
// In front of each block; 16 bytes keep the alignment that malloc gives.
struct alignas(16) Header {
    std::uint32_t mark;
    std::uint32_t watched;
    std::size_t size;
};
constexpr std::uint32_t kLive = 0x51A7E11Au, kFreed = 0xDEADB10Cu;

// volatile: the optimiser may assume that operator new and delete leave globals alone.
inline volatile bool watching = false;
inline volatile int inUse = 0, bad = 0;

struct Watch {
    Watch() { watching = true; }
    ~Watch() { watching = false; }
    Watch(const Watch&) = delete;
    Watch& operator=(const Watch&) = delete;
};

inline void* allocate(std::size_t n) {
    auto* h = static_cast<Header*>(std::malloc(sizeof(Header) + n));
    if (!h) throw std::bad_alloc();
    *h = Header{kLive, watching ? 1u : 0u, n};
    if (watching) {
        inUse = inUse + 1;
        std::memset(static_cast<void*>(h + 1), 0xCD, n);
    }
    return h + 1;
}
inline void release(void* p) {
    if (!p) return;
    auto* h = static_cast<Header*>(p) - 1;
    if (h->mark != kLive) {
        bad = bad + 1;
        return;
    }
    if (!h->watched) {
        h->mark = kFreed;
        std::free(h);
        return;
    }
    h->mark = kFreed;
    inUse = inUse - 1;
    std::memset(p, 0, h->size);
}
}  // namespace ipp_heap

void* operator new(std::size_t n) { return ipp_heap::allocate(n); }
void* operator new[](std::size_t n) { return ipp_heap::allocate(n); }
void operator delete(void* p) noexcept { ipp_heap::release(p); }
void operator delete[](void* p) noexcept { ipp_heap::release(p); }
void operator delete(void* p, std::size_t) noexcept { ipp_heap::release(p); }
void operator delete[](void* p, std::size_t) noexcept { ipp_heap::release(p); }

class SongCheck {
    using Ints = std::vector<int>;
    std::vector<::Song*> songs_;

    ::Song& song(int i) { return *songs_.at(static_cast<std::size_t>(i)); }
    template <class F>
    static auto watched(F f) {
        ipp_heap::Watch w;
        return f();
    }
    static Ints copied(const Ints& v) { return Ints(v.begin(), v.end()); }
    int keep(::Song* s) {
        songs_.push_back(s);
        return static_cast<int>(songs_.size()) - 1;
    }

public:
    SongCheck() {
        ipp_heap::inUse = 0;
        ipp_heap::bad = 0;
    }

    int newSong() {
        return keep(watched([] { return new ::Song(); }));
    }
    void addTrack(int s, Ints notes) {
        watched([&] { song(s).add(::Track(notes)); });
    }
    void addEcho(int s, Ints notes, Ints drops) {
        watched([&] { song(s).add(::EchoTrack(notes, drops)); });
    }
    Ints play(int s, int i) {
        Ints out;
        watched([&] { const Ints got = song(s).at(i).play(); ipp_heap::watching = false; out = copied(got); ipp_heap::watching = true; });
        return out;
    }
    int length(int s) {
        return watched([&] { return static_cast<int>(song(s).length()); });
    }
    void setNote(int s, int i, int k, int note) { song(s).at(i).setNote(k, note); }
    void replace(int s, int i, int from, int j) {
        watched([&] { song(s).replace(i, song(from).at(j)); });
    }
    void remove(int s, int i) {
        watched([&] { song(s).remove(i); });
    }
    int copySong(int s) {
        return keep(watched([&] { return new ::Song(song(s)); }));
    }
    void assignSong(int to, int from) {
        watched([&] { song(to) = song(from); });
    }
    std::vector<Ints> assignEcho(Ints notesA, Ints dropsA, Ints notesB, Ints dropsB) {
        std::vector<Ints> out(2);
        watched([&] {
            ::EchoTrack a(notesA, dropsA), b(notesB, dropsB);
            a = b;
            b.setNote(0, 0);
            const Ints playA = a.play(), playB = b.play();
            ipp_heap::watching = false;
            out[0] = copied(playA);
            out[1] = copied(playB);
            ipp_heap::watching = true;
        });
        return out;
    }
    Ints assignTrackToItself(Ints notes) {
        Ints out;
        watched([&] {
            ::Track t(notes);
            ::Track& same = t;
            t = same;
            const Ints got = t.play();
            ipp_heap::watching = false;
            out = copied(got);
            ipp_heap::watching = true;
        });
        return out;
    }
    void deleteSong(int s) {
        ::Song*& p = songs_.at(static_cast<std::size_t>(s));
        watched([&] { delete p; });
        p = nullptr;
    }
    int blocksInUse() { return ipp_heap::inUse; }
    int badDeletes() { return ipp_heap::bad; }
};

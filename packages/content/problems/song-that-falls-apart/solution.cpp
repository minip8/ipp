#include <algorithm>
#include <cstddef>
#include <vector>

// A list of notes.
class Track {
public:
    explicit Track(const std::vector<int>& notes)
        : count_(static_cast<int>(notes.size())), notes_(new int[notes.size()]) {
        std::copy(notes.begin(), notes.end(), notes_);
    }

    Track(const Track& other) : count_(other.count_), notes_(new int[static_cast<std::size_t>(other.count_)]) {
        std::copy(other.notes_, other.notes_ + other.count_, notes_);
    }

    Track& operator=(const Track& other) {
        if (this == &other) return *this;
        delete[] notes_;
        count_ = other.count_;
        notes_ = new int[static_cast<std::size_t>(count_)];
        std::copy(other.notes_, other.notes_ + count_, notes_);
        return *this;
    }

    virtual ~Track() { delete[] notes_; }

    // A new track of the same kind, owned by the caller.
    virtual Track* clone() const { return new Track(*this); }

    virtual std::vector<int> play() const { return std::vector<int>(notes_, notes_ + count_); }

    void setNote(int k, int note) { notes_[k] = note; }

protected:
    int count_;
    int* notes_;
};

// A track that is heard again, once for each drop, lowered by that drop.
class EchoTrack : public Track {
public:
    EchoTrack(const std::vector<int>& notes, const std::vector<int>& drops)
        : Track(notes), echoes_(static_cast<int>(drops.size())), drops_(nullptr) {
        if (echoes_ > 0) {
            drops_ = new int[drops.size()];
            std::copy(drops.begin(), drops.end(), drops_);
        }
    }

    EchoTrack(const EchoTrack& other) : Track(other), echoes_(other.echoes_), drops_(nullptr) { copyDrops(other); }

    EchoTrack& operator=(const EchoTrack& other) {
        if (this == &other) return *this;
        Track::operator=(other);
        delete[] drops_;
        drops_ = nullptr;
        echoes_ = other.echoes_;
        copyDrops(other);
        return *this;
    }

    ~EchoTrack() override { delete[] drops_; }

    Track* clone() const override { return new EchoTrack(*this); }

    std::vector<int> play() const override {
        std::vector<int> out = Track::play();
        for (int e = 0; e < echoes_; ++e)
            for (int k = 0; k < count_; ++k) out.push_back(notes_[k] - drops_[e]);
        return out;
    }

private:
    void copyDrops(const EchoTrack& other) {
        if (echoes_ == 0) return;
        drops_ = new int[static_cast<std::size_t>(echoes_)];
        std::copy(other.drops_, other.drops_ + echoes_, drops_);
    }

    int echoes_;
    int* drops_;
};

// A list of tracks of both kinds. The song owns them.
class Song {
public:
    Song() : size_(0), capacity_(0), tracks_(nullptr) {}

    Song(const Song& other) : Song() {
        for (int i = 0; i < other.size_; ++i) add(other.at(i));
    }

    Song& operator=(const Song& other) {
        if (this == &other) return *this;
        clear();
        for (int i = 0; i < other.size_; ++i) add(other.at(i));
        return *this;
    }

    ~Song() {
        clear();
        delete[] tracks_;
    }

    void add(const Track& track) {
        if (size_ == capacity_) grow();
        tracks_[size_++] = track.clone();
    }

    void replace(int i, const Track& track) {
        Track* copy = track.clone();  // first: track may be the one that goes
        delete tracks_[i];
        tracks_[i] = copy;
    }

    void remove(int i) {
        delete tracks_[i];
        for (int k = i; k + 1 < size_; ++k) tracks_[k] = tracks_[k + 1];
        --size_;
    }

    Track& at(int i) { return *tracks_[i]; }
    const Track& at(int i) const { return *tracks_[i]; }
    int size() const { return size_; }

    int length() const {
        int total = 0;
        for (int i = 0; i < size_; ++i) total += static_cast<int>(tracks_[i]->play().size());
        return total;
    }

private:
    void clear() {
        for (int i = 0; i < size_; ++i) delete tracks_[i];
        size_ = 0;
    }

    void grow() {
        capacity_ = capacity_ == 0 ? 2 : 2 * capacity_;
        Track** bigger = new Track*[static_cast<std::size_t>(capacity_)];
        std::copy(tracks_, tracks_ + size_, bigger);
        delete[] tracks_;
        tracks_ = bigger;
    }

    int size_;
    int capacity_;
    Track** tracks_;
};

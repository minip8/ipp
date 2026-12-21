#include <cstddef>
#include <iostream>
#include <memory>
#include <new>
#include <stdexcept>
#include <utility>

template <class T, std::size_t N>
class SmallVector {
    alignas(T) unsigned char buffer_[N * sizeof(T)];  // inline storage for the first N elements
    T* data_;                                         // buffer_ or a heap block
    std::size_t size_ = 0;
    std::size_t cap_ = N;

    T* inlineData() noexcept { return reinterpret_cast<T*>(buffer_); }
    bool onHeap() const noexcept { return cap_ > N; }  // capacity never drops back to N

    static T* allocate(std::size_t n) { return static_cast<T*>(::operator new(n * sizeof(T))); }
    void release() noexcept {
        if (onHeap()) ::operator delete(data_);
    }
    void destroyAll() noexcept {
        std::destroy_n(data_, size_);
        size_ = 0;
    }

    // Moves the elements into a new heap block of capacity n (n > size_).
    void reallocate(std::size_t n) {
        T* fresh = allocate(n);
        relocate(fresh);
        adopt(fresh, n);
    }
    void relocate(T* to) noexcept {
        for (std::size_t i = 0; i < size_; i++) ::new (to + i) T(std::move(data_[i]));
        std::destroy_n(data_, size_);
    }
    void adopt(T* block, std::size_t n) noexcept {
        release();
        data_ = block;
        cap_ = n;
    }

    // Takes other's elements: its heap block if it has one, else element by element.
    void steal(SmallVector& other) noexcept {
        if (other.onHeap()) {
            data_ = other.data_;
            cap_ = other.cap_;
        } else {
            for (std::size_t i = 0; i < other.size_; i++) ::new (data_ + i) T(std::move(other.data_[i]));
            std::destroy_n(other.data_, other.size_);
        }
        size_ = other.size_;
        other.data_ = other.inlineData();
        other.size_ = 0;
        other.cap_ = N;
    }

    template <class... Args>
    T& append(Args&&... args) {
        if (size_ < cap_) {
            ::new (data_ + size_) T(std::forward<Args>(args)...);
        } else {
            // Build the new element first: args may refer to an element of this vector.
            std::size_t n = cap_ * 2;
            T* fresh = allocate(n);
            ::new (fresh + size_) T(std::forward<Args>(args)...);
            relocate(fresh);
            adopt(fresh, n);
        }
        return data_[size_++];
    }

public:
    SmallVector() noexcept : data_(inlineData()) {}

    SmallVector(const SmallVector& other) : data_(inlineData()) {
        if (other.size_ > N) {
            data_ = allocate(other.size_);
            cap_ = other.size_;
        }
        for (; size_ < other.size_; size_++) ::new (data_ + size_) T(other.data_[size_]);
    }

    SmallVector& operator=(const SmallVector& other) {
        if (this == &other) return *this;
        if (other.size_ > cap_) {
            destroyAll();
            T* fresh = allocate(other.size_);
            adopt(fresh, other.size_);
        }
        std::size_t common = size_ < other.size_ ? size_ : other.size_;
        for (std::size_t i = 0; i < common; i++) data_[i] = other.data_[i];
        for (std::size_t i = common; i < other.size_; i++) ::new (data_ + i) T(other.data_[i]);
        if (size_ > other.size_) std::destroy(data_ + other.size_, data_ + size_);
        size_ = other.size_;
        return *this;
    }

    SmallVector(SmallVector&& other) noexcept : data_(inlineData()) { steal(other); }

    SmallVector& operator=(SmallVector&& other) noexcept {
        if (this == &other) return *this;
        destroyAll();
        release();
        data_ = inlineData();
        cap_ = N;
        steal(other);
        return *this;
    }

    ~SmallVector() {
        destroyAll();
        release();
    }

    void push_back(const T& value) { append(value); }
    void push_back(T&& value) { append(std::move(value)); }
    template <class... Args>
    T& emplace_back(Args&&... args) { return append(std::forward<Args>(args)...); }
    void pop_back() { std::destroy_at(data_ + --size_); }

    T& operator[](std::size_t i) { return data_[i]; }
    const T& operator[](std::size_t i) const { return data_[i]; }
    T& at(std::size_t i) {
        if (i >= size_) throw std::out_of_range("SmallVector::at");
        return data_[i];
    }
    const T& at(std::size_t i) const {
        if (i >= size_) throw std::out_of_range("SmallVector::at");
        return data_[i];
    }

    std::size_t size() const noexcept { return size_; }
    std::size_t capacity() const noexcept { return cap_; }
    bool empty() const noexcept { return size_ == 0; }
    void reserve(std::size_t n) {
        if (n > cap_) reallocate(n);
    }
    void clear() noexcept { destroyAll(); }

    T* begin() noexcept { return data_; }
    T* end() noexcept { return data_ + size_; }
    const T* begin() const noexcept { return data_; }
    const T* end() const noexcept { return data_ + size_; }
};

#include <cstddef>
#include <cstdint>
#include <cstring>
#include <new>

class PoolAllocator {
    static constexpr std::size_t kAlign = alignof(std::max_align_t);

    struct Node {
        Node* next;
    };

    std::size_t size_;
    std::size_t count_;
    std::size_t free_ = 0;
    std::byte* buffer_;
    Node* head_ = nullptr;  // free list, threaded through the free blocks

public:
    PoolAllocator(std::size_t blockSize, std::size_t blockCount)
        : size_((blockSize + kAlign - 1) / kAlign * kAlign),
          count_(blockCount),
          buffer_(static_cast<std::byte*>(::operator new(size_ * count_, std::align_val_t{kAlign}))) {
        // Push in reverse so the first allocations come out in address order.
        for (std::size_t i = count_; i-- > 0;) deallocate(buffer_ + i * size_);
    }

    ~PoolAllocator() { ::operator delete(buffer_, std::align_val_t{kAlign}); }

    PoolAllocator(const PoolAllocator&) = delete;
    PoolAllocator& operator=(const PoolAllocator&) = delete;

    void* allocate() {
        if (!head_) return nullptr;
        Node* n = head_;
        head_ = n->next;
        --free_;
        return n;
    }

    void deallocate(void* p) {
        if (!p) return;
        head_ = ::new (p) Node{head_};  // the block's memory becomes a free-list node
        ++free_;
    }

    std::size_t blockSize() const { return size_; }
    std::size_t available() const { return free_; }
};

#include <cstddef>
#include <cstdint>
#include <cstring>
#include <new>

class PoolAllocator {
public:
    PoolAllocator(std::size_t blockSize, std::size_t blockCount) {
        (void)blockSize;
        (void)blockCount;
    }

    ~PoolAllocator() {
    }

    PoolAllocator(const PoolAllocator&) = delete;
    PoolAllocator& operator=(const PoolAllocator&) = delete;

    // A free block, or nullptr if every block is in use. O(1), no heap allocation.
    void* allocate() {
        return nullptr;
    }

    // Gives a block back (nullptr does nothing). O(1), no heap allocation.
    void deallocate(void* p) {
        (void)p;
    }

    // The requested size rounded up to a multiple of alignof(std::max_align_t).
    std::size_t blockSize() const {
        return 0;
    }

    std::size_t available() const {
        return 0;
    }
};

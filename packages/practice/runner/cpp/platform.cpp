// What the C++ driver expects of its surroundings, where they are not Linux.
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>

#include <cstdlib>

namespace {
// The tests come through a named pipe instead of descriptor 3, and text mode would turn every
// "\n" the program prints into "\r\n".
struct Channel {
    Channel() {
        _setmode(1, _O_BINARY);
        _setmode(2, _O_BINARY);
        const char* path = std::getenv("IPP_CHANNEL");
        int fd = path ? _open(path, _O_RDONLY | _O_BINARY) : -1;
        if (fd >= 0 && fd != 3) {
            _dup2(fd, 3);
            _close(fd);
        }
    }
} channel;
}  // namespace
#endif

#ifdef __linux__
#include <malloc.h>
#include <pthread.h>

namespace {
// A new thread reserves as much stack as the main one may use, and a heap of its own. With our limits that
// leaves room for one or two threads.
struct SmallThreads {
    SmallThreads() {
        pthread_attr_t attr;
        pthread_attr_init(&attr);
        pthread_attr_setstacksize(&attr, 8 << 20);
#ifdef __GLIBC__
        pthread_setattr_default_np(&attr);
        mallopt(M_ARENA_MAX, 2);
#endif
        pthread_attr_destroy(&attr);
    }
} smallThreads;
}  // namespace
#endif

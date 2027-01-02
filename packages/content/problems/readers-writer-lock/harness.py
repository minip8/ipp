# interview++ test harness for "readers-writer-lock". Appended after the candidate's code in judged runs.
# Starts real threads on the candidate's lock and returns what they observed.
import sys
import threading
import time as _ipp_time  # the candidate may have `from time import time`


def _ipp_wait_for(done, seconds=1.0):
    """Waits for what a correct solution will do, so that a slow machine cannot fail it."""
    end = _ipp_time.monotonic() + seconds
    while not done():
        if _ipp_time.monotonic() > end:
            return False
        _ipp_time.sleep(0.001)
    return True


def _ipp_spinning():
    """Whether the process uses the processor while all its threads should be asleep."""
    _ipp_time.sleep(0.02)
    before = _ipp_time.process_time()
    _ipp_time.sleep(0.1)
    return _ipp_time.process_time() - before > 0.03


class _IppThreads:
    """Daemon threads whose first exception is raised again in join()."""

    def __init__(self):
        sys.setswitchinterval(1e-5)  # switch often, so that a missing lock shows
        self.threads = []
        self.error = None

    def start(self, target, *args):
        def body():
            try:
                target(*args)
            except BaseException as e:  # reported by join()
                self.error = self.error or e

        t = threading.Thread(target=body, daemon=True)
        self.threads.append(t)
        t.start()

    def check(self):
        if self.error is not None:
            raise self.error

    def join(self):
        for t in self.threads:
            while t.is_alive():
                t.join(0.01)
                self.check()
        self.check()


class SharedLockCheck:
    def _between(self, seconds):
        """One try of writerComesBetween. The writer cannot be seen waiting from outside, so it gets time for it."""
        lock = SharedLock()
        log = []
        threads = _IppThreads()
        coming = []

        def write():
            coming.append("writer")
            lock.lockWrite()
            log.append("writer in")
            _ipp_time.sleep(0.02)
            log.append("writer out")
            lock.unlockWrite()

        def read():
            coming.append("reader")
            lock.lockRead()
            log.append("reader B in")
            log.append("reader B out")
            lock.unlockRead()

        lock.lockRead()
        log.append("reader A in")
        for target, count in ((write, 1), (read, 2)):
            threads.start(target)
            _ipp_wait_for(lambda: len(coming) >= count)
            _ipp_time.sleep(seconds)
        log.append("reader A out")
        lock.unlockRead()
        threads.join()
        return log

    def readersTogether(self, n):
        lock = SharedLock()
        threads = _IppThreads()
        guard = threading.Lock()
        inside = most = 0

        def read():
            nonlocal inside, most
            lock.lockRead()
            with guard:
                inside += 1
                most = max(most, inside)
            _ipp_wait_for(lambda: most >= n)
            with guard:
                inside -= 1
            lock.unlockRead()

        for _ in range(n):
            threads.start(read)
        threads.join()
        return most

    def writersCount(self, writers, rounds):
        lock = SharedLock()
        threads = _IppThreads()
        number = 0

        def write():
            nonlocal number
            for i in range(rounds):
                lock.lockWrite()
                old = number
                if i % 3 == 0:
                    _ipp_time.sleep(0)
                number = old + 1
                lock.unlockWrite()

        for _ in range(writers):
            threads.start(write)
        threads.join()
        return number

    def mixed(self, readers, writers, rounds):
        lock = SharedLock()
        threads = _IppThreads()
        left = right = 0
        different = []

        def write():
            nonlocal left, right
            for _ in range(rounds):
                lock.lockWrite()
                left += 1
                _ipp_time.sleep(0)
                right = left
                lock.unlockWrite()

        def read():
            for i in range(rounds):
                lock.lockRead()
                a = left
                if i % 3 == 0:
                    _ipp_time.sleep(0)
                if a != right:
                    different.append(i)
                lock.unlockRead()

        for _ in range(writers):
            threads.start(write)
        for _ in range(readers):
            threads.start(read)
        threads.join()
        return [left, len(different)]

    def readersBehindWriter(self, n):
        lock = SharedLock()
        threads = _IppThreads()
        inside = []

        def read():
            lock.lockRead()
            inside.append(1)
            _ipp_wait_for(lambda: len(inside) >= n)
            lock.unlockRead()

        lock.lockWrite()
        for _ in range(n):
            threads.start(read)
        _ipp_time.sleep(0.05)
        before = len(inside)
        lock.unlockWrite()
        threads.join()
        return [before, len(inside)]

    def writerComesBetween(self):
        fair = ["reader A in", "reader A out", "writer in", "writer out", "reader B in", "reader B out"]
        log = []
        for seconds in (0.04, 0.12, 0.36):  # again with more time, in case the writer was slow to start
            log = self._between(seconds)
            if log == fair:
                break
        return log

    def writerAmongReaders(self, readers):
        lock = SharedLock()
        threads = _IppThreads()
        guard = threading.Lock()
        inside = 0
        wrote = stop = False

        def read():
            nonlocal inside
            while not stop:
                lock.lockRead()
                with guard:
                    inside += 1
                # Stays until another reader is inside. Gives up when a waiting writer keeps the others out.
                _ipp_wait_for(lambda: inside > 1 or stop, 0.06)
                _ipp_time.sleep(0.001)
                with guard:
                    inside -= 1
                lock.unlockRead()

        def write():
            nonlocal wrote
            lock.lockWrite()
            wrote = True
            lock.unlockWrite()

        for _ in range(readers):
            threads.start(read)
        _ipp_wait_for(lambda: threads.error or inside > 1)
        threads.start(write)
        _ipp_wait_for(lambda: threads.error or wrote)
        result = wrote
        stop = True
        threads.join()
        return result

    def spinsWhileWaiting(self):
        lock = SharedLock()
        threads = _IppThreads()

        def read():
            lock.lockRead()
            lock.unlockRead()

        def write():
            lock.lockWrite()
            lock.unlockWrite()

        lock.lockWrite()
        threads.start(read)
        threads.start(write)
        spins = _ipp_spinning()
        lock.unlockWrite()
        threads.join()
        return spins

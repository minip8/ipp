# interview++ test harness for "lock-from-a-semaphore". Appended after the candidate's code in judged runs.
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


class OwnedLockCheck:
    def _added(self, count, rounds, depth):
        lock = OwnedLock()
        threads = _IppThreads()
        number = 0

        def add():
            nonlocal number
            for i in range(rounds):
                for _ in range(depth):
                    lock.lock()
                old = number
                if i % 3 == 0:
                    _ipp_time.sleep(0)
                for _ in range(depth - 1):
                    lock.unlock()
                number = old + 1
                lock.unlock()

        for _ in range(count):
            threads.start(add)
        threads.join()
        return number

    def addTogether(self, threads, rounds):
        return self._added(threads, rounds, 1)

    def handOver(self, threads, rounds):
        return self._added(threads, rounds, 2)

    def lockAgain(self, times):
        lock = OwnedLock()
        threads = _IppThreads()
        inside = []

        def other():
            lock.lock()
            inside.append(1)
            lock.unlock()

        for _ in range(times):
            lock.lock()
        threads.start(other)
        for _ in range(times - 1):
            lock.unlock()
        _ipp_time.sleep(0.05)
        before = len(inside)
        lock.unlock()
        _ipp_wait_for(lambda: threads.error or inside)
        after = len(inside)
        threads.join()
        return [before, after]

    def unlockByStranger(self):
        lock = OwnedLock()
        threads = _IppThreads()
        answer = []
        inside = []

        def enter():
            lock.lock()
            inside.append(1)
            lock.unlock()

        lock.lock()
        threads.start(lambda: answer.append(1 if lock.unlock() else 0))
        threads.join()
        for _ in range(3):
            threads.start(enter)
        _ipp_time.sleep(0.05)
        before = len(inside)
        lock.unlock()
        _ipp_wait_for(lambda: threads.error or len(inside) == 3)
        after = len(inside)
        threads.join()
        return [answer[0], before, after]

    def unlockWithoutLock(self, times, threads):
        lock = OwnedLock()
        all_threads = _IppThreads()
        accepted = sum(1 for _ in range(times) if lock.unlock())
        guard = threading.Lock()
        inside = most = 0

        def use():
            nonlocal inside, most
            lock.lock()
            with guard:
                inside += 1
                most = max(most, inside)
            _ipp_time.sleep(0.01)
            with guard:
                inside -= 1
            lock.unlock()

        for _ in range(threads):
            all_threads.start(use)
        all_threads.join()
        return [accepted, most]

    def spinsWhileWaiting(self):
        lock = OwnedLock()
        threads = _IppThreads()

        def other():
            lock.lock()
            lock.unlock()

        lock.lock()
        threads.start(other)
        spins = _ipp_spinning()
        lock.unlock()
        threads.join()
        return spins

# interview++ test harness for "blocking-queue". Appended after the candidate's code in judged runs.
# Starts real threads on the candidate's queue and returns what they observed.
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


class QueueCheck:
    def __init__(self, capacity):
        self.capacity = capacity
        self.queue = BlockingQueue(capacity)

    def roundTrip(self, items):
        for v in items:
            self.queue.put(v)
        return [self.queue.take() for _ in items]

    def putsWithoutTake(self, n):
        done = []
        threads = _IppThreads()

        def put_all():
            for i in range(n):
                self.queue.put(i)
                done.append(i)

        threads.start(put_all)
        _ipp_wait_for(lambda: threads.error or len(done) >= min(n, self.capacity))
        threads.check()
        _ipp_time.sleep(0.03)
        out = [len(done), self.queue.size()]
        for _ in range(n):
            self.queue.take()
        threads.join()
        return out

    def takesWithoutPut(self, n):
        done = []
        threads = _IppThreads()
        for _ in range(n):
            threads.start(lambda: done.append(self.queue.take()))
        _ipp_time.sleep(0.05)
        threads.check()
        before = len(done)
        for i in range(n):
            self.queue.put(i)
        _ipp_wait_for(lambda: threads.error or len(done) >= n)
        threads.check()
        after = len(done)
        for i in range(after, n):  # frees takers that were not woken
            self.queue.put(i)
        threads.join()
        return [before, after]

    def transfer(self, producers, consumers, itemsEach):
        total = producers * itemsEach
        got = [[] for _ in range(consumers)]
        threads = _IppThreads()

        def produce(p):
            for i in range(itemsEach):
                self.queue.put(p * itemsEach + i)

        def consume(c):
            for _ in range(total // consumers + (c < total % consumers)):
                got[c].append(self.queue.take())

        for p in range(producers):
            threads.start(produce, p)
        for c in range(consumers):
            threads.start(consume, c)
        threads.join()
        seen = set()
        again = late = 0
        for mine in got:
            last = {}
            for v in mine:
                if v not in range(total):
                    continue
                again += v in seen
                seen.add(v)
                p = v // itemsEach
                late += v < last.get(p, -1)
                last[p] = max(v, last.get(p, -1))
        return [len(seen), again, late]

    def spinsWhileFull(self):
        threads = _IppThreads()

        def fill():
            for i in range(self.capacity + 1):
                self.queue.put(i)

        threads.start(fill)
        _ipp_wait_for(lambda: threads.error or self.queue.size() >= self.capacity)
        spins = _ipp_spinning()
        for _ in range(self.capacity + 1):
            self.queue.take()
        threads.join()
        return spins

    def spinsWhileEmpty(self):
        threads = _IppThreads()
        threads.start(self.queue.take)
        spins = _ipp_spinning()
        self.queue.put(1)
        threads.join()
        return spins

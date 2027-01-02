# interview++ test harness for "worker-pool". Appended after the candidate's code in judged runs.
# Gives real jobs to the candidate's pool and returns what they observed.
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


class _IppCounter:
    def __init__(self):
        self.lock = threading.Lock()
        self.value = 0

    def add(self, n=1):
        with self.lock:
            self.value += n
            return self.value


class PoolCheck:
    def __init__(self, workers):
        self.workers = workers
        sys.setswitchinterval(1e-5)  # switch often, so that a missing lock shows

    def startOrder(self, n):
        order = []
        pool = WorkerPool(self.workers)
        for i in range(n):
            pool.submit(lambda i=i: order.append(i))
        pool.shutdown()
        return list(order)

    def runAll(self, n):
        ran = _IppCounter()
        pool = WorkerPool(self.workers)
        for _ in range(n):
            pool.submit(lambda: ran.add() and None)
        pool.shutdown()
        return ran.value

    def together(self, n):
        pool = WorkerPool(self.workers)
        ids = set()
        most = [0]
        lock = threading.Lock()
        expected = min(n, self.workers)
        for _ in range(2):
            started, inside, ended = _IppCounter(), _IppCounter(), _IppCounter()

            def job(started=started, inside=inside, ended=ended):
                now = inside.add()
                with lock:
                    ids.add(threading.current_thread())  # idents are reused
                    most[0] = max(most[0], now)
                started.add()
                _ipp_wait_for(lambda: started.value >= expected, 0.8)
                _ipp_time.sleep(0.005)
                inside.add(-1)
                ended.add()

            for _ in range(n):
                pool.submit(job)
            _ipp_wait_for(lambda: ended.value >= n, 60)
        pool.shutdown()
        return [most[0], len(ids)]

    def submitWhileBusy(self, n):
        gate = threading.Event()
        busy, ran, submitted = _IppCounter(), _IppCounter(), _IppCounter()
        pool = WorkerPool(self.workers)
        threads = _IppThreads()

        def block():
            busy.add()
            gate.wait()
            ran.add()

        def submit_all():
            for _ in range(self.workers):
                pool.submit(block)
            _ipp_wait_for(lambda: busy.value >= self.workers)
            for _ in range(n):
                pool.submit(lambda: ran.add() and None)
                submitted.add()

        threads.start(submit_all)
        _ipp_wait_for(lambda: threads.error or submitted.value >= n, 1.5)
        while_busy = submitted.value
        gate.set()
        threads.join()
        pool.shutdown()
        return [while_busy, ran.value]

    def withFailures(self, n):
        ran = _IppCounter()
        pool = WorkerPool(self.workers)

        def job(i):
            if i % 3 == 0:
                raise ValueError("this job fails on purpose")
            ran.add()

        for i in range(n):
            pool.submit(lambda i=i: job(i))
        pool.shutdown()
        return ran.value

    def chain(self, length):
        ran = _IppCounter()
        pool = WorkerPool(self.workers)

        def link():
            if ran.add() < length:
                pool.submit(link)

        pool.submit(link)
        _ipp_wait_for(lambda: ran.value >= length, 1.5)
        before = ran.value
        pool.shutdown()
        return before

    def afterShutdown(self):
        ran = _IppCounter()
        pool = WorkerPool(self.workers)
        pool.shutdown()
        taken = pool.submit(lambda: ran.add() and None)
        _ipp_time.sleep(0.02)
        return [1 if taken else 0, ran.value]

    def spinsWhileIdle(self):
        ran = _IppCounter()
        pool = WorkerPool(self.workers)
        pool.submit(lambda: ran.add() and None)
        _ipp_wait_for(lambda: ran.value == 1)
        spins = _ipp_spinning()
        pool.shutdown()
        return spins

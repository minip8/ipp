# interview++ test harness for "speak-in-turn". Appended after the candidate's code in judged runs.
# Runs the candidate's code on n real threads and returns what was said.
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


class TurnsCheck:
    def _counted(self, n, last, late):
        turns = Turns(n, last)
        said = []
        threads = _IppThreads()

        def body(id):
            def say(k):
                if k % 3 == 0:
                    _ipp_time.sleep(0)  # another thread may not speak meanwhile
                if k < 8:
                    _ipp_time.sleep(0.001)
                said.append([k, id])

            turns.run(id, say)

        for id in range(n - 1, -1, -1):
            if id != late:
                threads.start(body, id)
        if late is not None:
            _ipp_time.sleep(0.04)
            threads.start(body, late)
        threads.join()
        return said

    def count(self, n, last):
        return self._counted(n, last, None)

    def countWithLateThread(self, n, last, late):
        return self._counted(n, last, late)

    def returned(self, n, last):
        turns = Turns(n, last)
        back = []
        threads = _IppThreads()

        def body(id):
            turns.run(id, lambda k: None)
            back.append(id)

        for id in range(n):
            threads.start(body, id)
        threads.join()
        return len(back)

    def spinsWhileWaiting(self, n):
        turns = Turns(n, 2 * n)
        threads = _IppThreads()
        for id in range(1, n):
            threads.start(turns.run, id, lambda k: None)
        spins = _ipp_spinning()
        turns.run(0, lambda k: None)
        threads.join()
        return spins

# interview++ test harness for "close-calls-on-two-wires". Appended after the candidate's code in judged runs.
# Plays two wires to the candidate's function and returns which pairs it reported and when.
import sys
import threading
import time as _ipp_time  # the candidate may have `from time import time`
from collections import deque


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


class _IppReading:
    __slots__ = ("value", "_gone")

    def __init__(self, value, gone):
        self.value = value
        self._gone = gone

    def __del__(self):
        self._gone.append(1)  # append is atomic; a lock here could be taken twice by one thread


class _IppLab:
    """Two wires, the pairs reported so far, and a count of the readings that the candidate's code holds."""

    def __init__(self):
        sys.setswitchinterval(1e-5)  # switch often, so that a missing lock shows
        self.sent = threading.Condition()
        self.ready = [deque(), deque()]
        self.ended = [False, False]
        self.pairs = []
        self.given = 0
        self.gone = []
        self.most_held = 0
        # While `quiet` is silent at `floor`, each larger reading of the other wire can still be in a pair. So it has to
        # be kept in some form, also where the code lets go of the object and keeps its value.
        self.quiet, self.floor, self.ahead = None, 0, 0
        self.error = None

    def next(self, wire):
        with self.sent:
            while not self.ready[wire] and not self.ended[wire]:
                self.sent.wait()
            if not self.ready[wire]:
                return None
            self.given += 1
            self.most_held = max(self.most_held, self.given - len(self.gone))
            value = self.ready[wire].popleft()
            if self.quiet == 1 - wire and not self.ended[self.quiet] and value > self.floor:
                self.ahead += 1
                self.most_held = max(self.most_held, self.ahead)
            return _IppReading(value, self.gone)

    def send(self, wire, *values):
        with self.sent:
            self.ready[wire].extend(values)
            self.sent.notify_all()

    def end(self, wire):
        with self.sent:
            self.ended[wire] = True
            self.sent.notify_all()

    def start(self, limit):
        def body():
            try:
                Solution().pairUp(lambda: self.next(0), lambda: self.next(1), limit, self._emit)
            except BaseException as e:  # raised again in join()
                self.error = e

        self.runner = threading.Thread(target=body, daemon=True)
        self.runner.start()

    def _emit(self, a, b):
        self.pairs.append([a, b])

    def check(self):
        if self.error is not None:
            raise self.error

    def join(self):
        self.runner.join()
        self.check()

    def take_pairs(self):
        self.check()
        n = len(self.pairs)
        out, self.pairs[:n] = self.pairs[:n], []
        return sorted(out)


class PairCheck:
    def __init__(self, limit):
        self.limit = limit

    def _too_many(self, lab):
        return max(0, lab.most_held - (4 * self.limit + 4))

    def steps(self, feed):
        lab = _IppLab()
        lab.start(self.limit)
        out = []
        sent = [[], []]
        patience = 1.0
        for wire, value in feed:
            wire -= 1
            if value < 0:
                lab.end(wire)
                out.append([])
                continue
            partners = sum(abs(o - value) < self.limit for o in sent[1 - wire])
            sent[wire].append(value)
            lab.send(wire, value)
            if partners and not _ipp_wait_for(lambda: lab.error or len(lab.pairs) >= partners, patience):
                patience = 0.02  # wrong already, so do not wait for long again
            out.append(lab.take_pairs())
        lab.end(0)
        lab.end(1)
        lab.join()
        out.append(lab.take_pairs())
        return out

    def oneSilent(self, silent, value, count):
        lab = _IppLab()
        quiet = silent - 1
        lab.quiet, lab.floor = quiet, value
        if value >= 0:
            lab.send(quiet, value)
        lab.send(1 - quiet, *range(count))
        lab.start(self.limit)
        _ipp_wait_for(lambda: lab.error or self._too_many(lab), 0.1)  # time to fetch too many
        lab.end(1 - quiet)
        _ipp_time.sleep(0.005)
        lab.end(quiet)
        lab.join()
        return [len(lab.pairs), self._too_many(lab)]

    def spinsWhileSilent(self, silent):
        lab = _IppLab()
        lab.send(silent - 1, 5)
        lab.send(2 - silent, *range(20000))
        lab.start(self.limit)
        _ipp_time.sleep(0.05)
        lab.check()
        spins = _ipp_spinning()
        lab.end(0)
        lab.end(1)
        lab.join()
        return spins

    def longRun(self, count, gaps):
        lab = _IppLab()
        for wire in range(2):
            lab.send(wire, *range(0, count * gaps[wire], gaps[wire]))
            lab.end(wire)
        lab.start(self.limit)
        lab.join()
        return [len(lab.pairs), sum(a for a, _ in lab.pairs), sum(b for _, b in lab.pairs), self._too_many(lab)]

# interview++ test harness for "many-pens-one-logbook". Appended after the candidate's code in judged runs.
# Gives the candidate's writer a simulated disk, starts real threads on it and returns what they observed.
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


class _IppDisk:
    def __init__(self, sync_seconds):
        self.sync_seconds = sync_seconds
        self.lock = threading.Lock()
        self.file = bytearray()
        self.durable = 0
        self.syncs = 0
        self.gate = threading.Event()
        self.gate.set()

    def append(self, data):
        """In two halves, so that calls that overlap mix their bytes."""
        data = bytes(data)
        half = len(data) // 2
        with self.lock:
            self.file += data[:half]
        _ipp_time.sleep(0)
        with self.lock:
            self.file += data[half:]

    def sync(self):
        with self.lock:
            covered = len(self.file)
            self.syncs += 1
        if self.sync_seconds:
            _ipp_time.sleep(self.sync_seconds)
        self.gate.wait()
        with self.lock:
            self.durable = max(self.durable, covered)


def _ipp_filler(seed, size):
    """All byte values occur, newlines and zeros among them."""
    return bytes((seed * 31 + j * 7) % 256 for j in range(size))


def _ipp_record(rid):
    return bytes([rid % 256, rid // 256]) + _ipp_filler(rid, rid * 7 % 60)


def _ipp_id(record, total):
    if not isinstance(record, (bytes, bytearray)) or len(record) < 2:
        return -1
    rid = record[0] + 256 * record[1]
    return rid if rid < total and bytes(record) == _ipp_record(rid) else -1


class LogCheck:
    def __init__(self):
        self.syncs = self.pushes = 0

    def _write(self, sizes):
        disk = _IppDisk(0)
        writer = LogWriter(disk)
        self.records = []
        start = 0
        for i, size in enumerate(sizes):
            start = len(disk.file)
            self.records.append(_ipp_filler(i, size))
            writer.push(self.records[-1])
        return bytes(disk.file), start

    def _found(self, file):
        got = list(LogWriter.recover(file))
        return len(got) if got == self.records[: len(got)] else -1

    def _spoilt(self, sizes, spoil):
        file, start = self._write(sizes)
        files = [spoil(file, at) for at in range(start, len(file))]
        counts = [self._found(f) for f in files if f != file]
        return [min(counts), max(counts)] if counts else [-1, -1]

    def recoverWhole(self, sizes):
        return self._found(self._write(sizes)[0])

    def recoverCut(self, sizes):
        return self._spoilt(sizes, lambda file, at: file[:at])

    def recoverZeros(self, sizes):
        return self._spoilt(sizes, lambda file, at: file[:at] + bytes(len(file) - at))

    def recoverDamaged(self, sizes):
        return self._spoilt(sizes, lambda file, at: file[:at] + bytes([file[at] ^ 0x5A]) + file[at + 1 :])

    def pushAll(self, threads, each):
        total = threads * each
        disk = _IppDisk(0.003)
        writer = LogWriter(disk)
        durable_then = [0] * total
        running = _IppThreads()

        def push_mine(t):
            for rid in range(t * each, (t + 1) * each):
                writer.push(_ipp_record(rid))
                durable_then[rid] = disk.durable

        for t in range(threads):
            running.start(push_mine, t)
        running.join()
        self.syncs, self.pushes = disk.syncs, total
        file = bytes(disk.file)
        seen = set()
        last = {}
        again = late = 0
        for r in LogWriter.recover(file):
            rid = _ipp_id(r, total)
            if rid < 0:
                continue
            again += rid in seen
            seen.add(rid)
            late += rid < last.get(rid // each, -1)
            last[rid // each] = max(rid, last.get(rid // each, -1))
        by_length = {}
        for rid, length in enumerate(durable_then):
            by_length.setdefault(length, []).append(rid)
        not_durable = 0
        for length, rids in by_length.items():
            there = {_ipp_id(r, total) for r in LogWriter.recover(file[:length])}
            not_durable += sum(rid not in there for rid in rids)
        return [len(seen), again, late, not_durable]

    def fewSyncs(self):
        return self.syncs * 2 <= self.pushes

    def spinsWhileSyncing(self, threads):
        disk = _IppDisk(0)
        writer = LogWriter(disk)
        disk.gate.clear()
        running = _IppThreads()
        for t in range(threads):
            running.start(writer.push, _ipp_record(t))
        _ipp_wait_for(lambda: running.error or disk.syncs)
        running.check()
        spins = _ipp_spinning()
        disk.gate.set()
        running.join()
        return spins

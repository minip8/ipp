# interview++ test harness for "after-the-power-cut". Appended after the candidate's code in judged runs.
# Runs the candidate's store on a simulated disk whose power can fail at any call, and returns what it found.


class _IppPowerCut(BaseException):
    """The power has failed."""


class _IppDisk:
    def __init__(self):
        self.files = {}  # name -> [bytearray, number of durable bytes]
        self.left = -1  # changing calls until the power fails; -1: it does not
        self.dark = False

    def copy(self):
        other = _IppDisk()
        other.files = {name: [bytearray(data), durable] for name, (data, durable) in self.files.items()}
        return other

    def _check(self):
        if self.dark:
            raise _IppPowerCut()

    def _count(self):
        if self.left == 0:
            self.dark = True
            self.left = -1
            raise _IppPowerCut()
        if self.left > 0:
            self.left -= 1

    def read(self, name):
        self._check()
        return bytes(self.files[name][0]) if name in self.files else b""

    def append(self, name, data):
        self._check()
        self.files.setdefault(name, [bytearray(), 0])[0] += bytes(data)
        self._count()

    def sync(self, name):
        self._check()
        self._count()
        if name in self.files:
            self.files[name][1] = len(self.files[name][0])

    def rename(self, old, new):
        self._check()
        if old not in self.files:
            raise FileNotFoundError(f"rename: there is no file {old!r}")
        self._count()
        self.files[new] = self.files.pop(old)

    def remove(self, name):
        self._check()
        self._count()
        self.files.pop(name, None)

    def power_on(self, keep):
        """Each file keeps its durable bytes and the first `keep` of the others."""
        for f in self.files.values():
            del f[0][f[1] + keep :]
            f[1] = len(f[0])
        self.dark = False

    def not_durable(self):
        return max((len(data) - durable for data, durable in self.files.values()), default=0)

    def small(self, limit):
        return len(self.files) <= 10 and limit >= sum(len(data) for data, _ in self.files.values())


class _IppWorld:
    def __init__(self, disk):
        self.disk = disk
        self.store = None

    def open(self):
        self.store = Store(self.disk)

    def cut(self, keep):
        self.store = None
        self.disk.power_on(keep)

    def run(self, op):
        kind, key, value = op
        if kind == "put":
            self.store.put(key, value)
        elif kind == "erase":
            self.store.erase(key)
        else:
            self.cut(0)
            self.open()


def _ipp_apply(model, op):
    kind, key, value = op
    if kind == "put":
        model[key] = value
    elif kind == "erase":
        model.pop(key, None)


_IPP_CUT = ("cut", "", "")


class StoreCheck:
    def __init__(self):
        self.main = _IppWorld(_IppDisk())
        self.main.open()
        self.history = []
        self.now = {}
        self.live = 0
        self.small = True

    def _run(self, op):
        self.history.append(op)
        self.main.run(op)
        kind, key, value = op
        if kind != "cut" and key in self.now:
            self.live -= len(key) + len(self.now[key]) + 20
        if kind == "put":
            self.live += len(key) + len(value) + 20
        _ipp_apply(self.now, op)
        if self.small and not self.main.disk.small(3 * self.live + 3000):
            self.small = False

    def put(self, key, value):
        self._run(("put", key, value))

    def erase(self, key):
        self._run(("erase", key, ""))

    def get(self, key):
        return self.main.store.get(key)

    def putMany(self, count, keys, size):
        for i in range(count):
            self._run(("put", f"k{i % keys}", str(i)[:size].ljust(size, ".")))

    def powerCut(self):
        self._run(_IPP_CUT)

    def diskStaysSmall(self):
        return self.small

    def _sound_after(self, dead, keep, open_calls, op, model, keys):
        """Opens the store after a power cut during `op`, compares, goes on writing, and compares again.
        open_calls: the power fails again after that many calls of the opening (-1: it does not).
        Returns whether all was right, and whether the power did fail again."""
        w = _IppWorld(dead.copy())
        w.disk.power_on(keep)
        again = False
        if open_calls >= 0:
            w.disk.left = open_calls
            try:
                w.open()
            except _IppPowerCut:
                again = True
            w.disk.left = -1
            w.cut(w.disk.not_durable() // 2)
        w.open()
        model = dict(model)
        if op[0] != "cut":
            after = dict(model)
            _ipp_apply(after, op)
            if w.store.get(op[1]) == after.get(op[1], ""):
                model = after

        def same():
            return all(w.store.get(k) == model.get(k, "") for k in keys)

        if not same():
            return False, again
        for i in range(12):  # enough for every store to compact once more
            more = ("put", "go on", chr(ord("a") + i) * 400)
            w.run(more)
            _ipp_apply(model, more)
            w.run(_IPP_CUT)
            if not same():
                return False, again
        return True, again

    def powerCutEverywhere(self):
        keys = {"go on"} | {op[1] for op in self.history if op[0] != "cut"}
        wrong = 0
        for calls in range(5000):
            w = _IppWorld(_IppDisk())
            w.disk.left = calls
            model = {}
            during = _IPP_CUT
            try:
                w.open()
                for op in self.history:
                    during = op
                    w.run(op)
                    _ipp_apply(model, op)
                break
            except _IppPowerCut:
                pass
            dead = w.disk
            whole = dead.not_durable()
            for keep in {0, min(1, whole), whole // 2, max(0, whole - 1), whole}:
                wrong += not self._sound_after(dead, keep, -1, during, model, keys)[0]
            for open_calls in range(8):
                ok, again = self._sound_after(dead, whole // 2, open_calls, during, model, keys)
                if not again:
                    break
                wrong += not ok
        return wrong

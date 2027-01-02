# interview++ test harness for "back-in-service-carefully". Appended after the candidate's code in judged runs.
# Owns the clock and the tasks: a task runs on its own thread and ends when the test says so, so calls overlap exactly.
import threading
import time as _ipp_time  # the candidate may have `from time import time`


class _IppBoom(Exception):
    pass


class _IppCall:
    def __init__(self):
        self.entered = False
        self.outcome = None  # set by the test: "S", "F" or "X"
        self.result = None


class BreakerCheck:
    def __init__(self, failLimit, coolDown, trials):
        self.now = 0
        self.trials = trials
        self.cv = threading.Condition()
        self.hold = None  # called by the clock, when set
        self.stuck = False  # a call got stuck: nobody waits for anything any more
        self.calls = {}
        self.breaker = Breaker(failLimit, coolDown, trials, self._clock)

    def _clock(self):
        hold = self.hold
        if hold is not None:
            hold()
        return self.now

    def _wait(self, done, seconds=1.0):
        end = _ipp_time.monotonic() + seconds
        with self.cv:
            while not done():
                left = end - _ipp_time.monotonic()
                if left <= 0 or self.stuck:
                    return False
                self.cv.wait(left)
        return True

    def _stuck(self):
        self._tell(lambda: setattr(self, "stuck", True))
        return "stuck"

    def _tell(self, change):
        with self.cv:
            change()
            self.cv.notify_all()

    @staticmethod
    def _end(outcome):
        if outcome == "X":
            raise _IppBoom
        return outcome == "S"

    def _result(self, task):
        try:
            return str(self.breaker.call(task))
        except _IppBoom:
            return "raised"
        except Exception as e:
            return f"error: {type(e).__name__}"

    def setTime(self, time):
        self.now = time

    def state(self):
        return self.breaker.state()

    def run(self, outcomes):
        return [self._result(lambda: self._end(o)) for o in outcomes]

    def begin(self, id):
        if self.stuck:
            return "stuck"
        c = self.calls[id] = _IppCall()

        def task():
            self._tell(lambda: setattr(c, "entered", True))
            self._wait(lambda: c.outcome is not None, 30)
            return self._end(c.outcome)

        def body():
            r = self._result(task)
            self._tell(lambda: setattr(c, "result", r))

        threading.Thread(target=body, daemon=True).start()
        if not self._wait(lambda: c.entered or c.result is not None):
            return self._stuck()
        return "running" if c.entered else c.result

    def end(self, id, outcome):
        if self.stuck:
            return "stuck"
        c = self.calls[id]
        self._tell(lambda: setattr(c, "outcome", outcome))
        return c.result if self._wait(lambda: c.result is not None) else self._stuck()

    def rush(self, threads):
        """All threads call at the same moment: the clock answers once all have asked it, or after a while."""
        seen = {"clock": 0, "in": 0, "most": 0, "ran": 0, "decided": 0}

        def add(**by):
            for k, v in by.items():
                seen[k] += v
            seen["most"] = max(seen["most"], seen["in"])

        def hold():
            self._tell(lambda: add(clock=1))
            self._wait(lambda: seen["clock"] >= threads or self.hold is None, 0.1)
            self.hold = None
            self._tell(lambda: None)

        def task():
            self._tell(lambda: add(**{"in": 1, "ran": 1, "decided": 1}))
            if not self._wait(lambda: seen["decided"] >= threads):
                self._stuck()
            self._tell(lambda: add(**{"in": -1}))
            return True

        def body():
            if self._result(task) == "refused":
                self._tell(lambda: add(decided=1))

        self.hold = hold
        ts = [threading.Thread(target=body, daemon=True) for _ in range(threads)]
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        self.hold = None
        return [seen["ran"], seen["most"]]

    def askWhileStarting(self):
        """One thread asks for the state and is held up in the clock, while others start trial calls."""
        seen = {"asked": False, "go": False, "state": None}
        asker = None

        def hold():
            if threading.current_thread() is asker:
                self._tell(lambda: seen.update(asked=True))
                self._wait(lambda: seen["go"], 30)

        def ask():
            s = self.breaker.state()
            self._tell(lambda: seen.update(state=s))

        asker = threading.Thread(target=ask, daemon=True)
        self.hold = hold
        asker.start()
        self._wait(lambda: seen["asked"] or seen["state"] is not None)
        out = []
        first = threading.Thread(target=lambda: out.append(self.begin(-1)), daemon=True)
        first.start()
        self._wait(lambda: -1 in self.calls and self.calls[-1].entered, 0.15)
        self._tell(lambda: seen.update(go=True))
        self._wait(lambda: seen["state"] is not None)
        self.hold = None
        first.join()
        for i in range(self.trials):
            out.append(self.begin(-2 - i))
        for i in range(self.trials + 1):
            c = self.calls.get(-1 - i)  # missing if the calls are stuck
            if c is not None and c.entered:
                self.end(-1 - i, "S")
        return [seen["state"], *out]

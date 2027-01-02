import threading
from typing import Callable


class Breaker:
    """Stands in front of a service and stops the calls while it fails."""

    def __init__(self, fail_limit: int, cool_down: int, trials: int, clock: Callable[[], int]):
        self.fail_limit = fail_limit
        self.cool_down = cool_down
        self.trials = trials
        self.clock = clock
        self.lock = threading.Lock()
        self.mode = "closed"
        self.round = 0  # goes up whenever the mode changes
        self.failures = 0
        self.opened_at = 0
        self.started = 0  # trial calls let through
        self.passed = 0  # trial calls that succeeded

    def call(self, task: Callable[[], bool]) -> str:
        with self.lock:
            round = self._enter()
        if round is None:
            return "refused"
        ok = False
        try:
            ok = task()
        finally:
            with self.lock:
                self._leave(round, ok)
        return "done" if ok else "failed"

    def state(self) -> str:
        with self.lock:
            self._refresh()
            return self.mode

    def _enter(self):
        """Returns the round in which the call was let through, or None."""
        self._refresh()
        if self.mode == "open":
            return None
        if self.mode == "trial":
            if self.started >= self.trials:
                return None
            self.started += 1
        return self.round

    def _leave(self, round, ok):
        if round != self.round:
            return  # the mode has changed since: an old result
        if self.mode == "closed":
            if ok:
                self.failures = 0
            else:
                self.failures += 1
                if self.failures >= self.fail_limit:
                    self._open()
        elif ok:
            self.passed += 1
            if self.passed == self.trials:
                self._switch("closed")
        else:
            self._open()

    def _refresh(self):
        """Changes from open to trial when the time has come."""
        if self.mode == "open" and self.clock() >= self.opened_at + self.cool_down:
            self._switch("trial")

    def _open(self):
        self.opened_at = self.clock()
        self._switch("open")

    def _switch(self, mode):
        self.mode = mode
        self.round += 1
        self.failures = 0
        self.started = 0
        self.passed = 0

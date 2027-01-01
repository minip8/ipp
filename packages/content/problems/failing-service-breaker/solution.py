from collections import deque


class Breaker:
    def __init__(self, limit: int, window: int, cooldown: int):
        self.limit, self.window, self.cooldown = limit, window, cooldown
        self.closed = True
        self.trial = False  # one is under way
        self.opened_at = 0
        self.period = 0  # goes up whenever the breaker opens or closes
        self.failures = deque()  # times, in the current closed period
        self.period_of = [None]  # by call id; ids start at 1

    def start(self, time: int) -> int:
        if not self.closed:
            if self.trial or time < self.opened_at + self.cooldown:
                return 0
            self.trial = True
        self.period_of.append(self.period)
        return len(self.period_of) - 1

    def finish(self, id: int, time: int, ok: bool) -> None:
        if self.period_of[id] != self.period:
            return
        if not self.closed:
            if ok:
                self.closed = True
                self.trial = False
                self.period += 1
            else:
                self._open(time)
        elif not ok:
            while self.failures and self.failures[0] <= time - self.window:
                self.failures.popleft()
            self.failures.append(time)
            if len(self.failures) >= self.limit:
                self._open(time)

    def state(self, time: int) -> str:
        if self.closed:
            return "closed"
        return "open" if time < self.opened_at + self.cooldown else "half-open"

    def _open(self, time: int) -> None:
        self.closed = self.trial = False
        self.opened_at = time
        self.period += 1
        self.failures.clear()

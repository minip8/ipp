# interview++ test harness for "wrap-these-two-first". Appended after the candidate's code in judged runs.
# Gives the candidate a lookup that really blocks, and returns the answer with what the lookups observed.
import threading as _ipp_threading
import time as _ipp_time  # the candidate may have `from time import time`


class _IppService:
    PATIENCE = 1.0  # seconds without any news before a waiting lookup gives up

    def __init__(self, orders, minutes, full, slow):
        self.index = {order: i for i, order in enumerate(orders)}
        self.minutes, self.full, self.slow = minutes, full, slow
        self.changed = _ipp_threading.Condition()
        self.calls = self.running = self.peak = self.ended = self.before_slow = 0
        self.gave_up = False

    def _wait_until(self, done):
        """Waits for what a correct solution will do, as long as anything still happens."""
        while not done() and not self.gave_up:
            news = self.calls + self.ended
            if not self.changed.wait(self.PATIENCE) and news == self.calls + self.ended:
                self.gave_up = True
                self.changed.notify_all()

    def arrival(self, order):
        i = self.index.get(order)
        if i is None:
            raise ValueError(f"there is no order {order}")
        with self.changed:
            self.calls += 1
            self.running += 1
            self.peak = max(self.peak, self.running)
            first = self.calls <= self.full
            self.changed.notify_all()
            if i == self.slow:
                self._wait_until(lambda: self.ended >= len(self.minutes) - 1)
                self.before_slow = self.ended
            elif first and self.slow is None:
                self._wait_until(lambda: self.peak >= self.full)
        if self.slow is None:
            # The first ones stay a little longer, so that one call too many shows.
            _ipp_time.sleep(0.02 if first else 0.0002 * (i * 7 % 5))
        with self.changed:
            self.running -= 1
            self.ended += 1
            self.changed.notify_all()
        if self.minutes[i] < 0:
            raise RuntimeError("the service cannot tell")
        return self.minutes[i]


class BouquetCheck:
    def firstTwo(self, orders, minutes, atOnce):
        service = _IppService(orders, minutes, min(atOnce, len(orders)), None)
        answer = Solution().firstTwo(list(orders), atOnce, service.arrival)
        return [answer, [service.calls, service.peak]]

    def withSlowLookup(self, orders, minutes, atOnce, slow):
        service = _IppService(orders, minutes, 0, slow)
        answer = Solution().firstTwo(list(orders), atOnce, service.arrival)
        return [answer, [service.before_slow]]

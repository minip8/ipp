import heapq


class TimerService:
    def __init__(self):
        self.running = {}  # id -> (version, period)
        self.queue = []  # (due, id, version), may hold entries of stopped timers
        self.versions = 0

    def _drop_stale(self) -> None:
        while self.queue:
            _, id, version = self.queue[0]
            if id in self.running and self.running[id][0] == version:
                return
            heapq.heappop(self.queue)

    def start(self, now: int, id: int, delay: int, period: int) -> None:
        self.versions += 1
        self.running[id] = (self.versions, period)
        heapq.heappush(self.queue, (now + delay, id, self.versions))

    def cancel(self, id: int) -> bool:
        return self.running.pop(id, None) is not None

    def alarm(self) -> int:
        self._drop_stale()
        return self.queue[0][0] if self.queue else -1

    def interrupt(self, now: int) -> list[int]:
        fired = []
        while 0 <= self.alarm() <= now:
            due, id, version = self.queue[0]
            fired.append(id)
            period = self.running[id][1]
            if period:
                heapq.heapreplace(self.queue, (due + period, id, version))
            else:
                heapq.heappop(self.queue)
                del self.running[id]
        return fired

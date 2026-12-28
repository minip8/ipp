from bisect import bisect_left, insort
from heapq import heappop, heappush


class RepeatFilter:
    def __init__(self, window: int, delay: int):
        self.window = window
        self.delay = delay
        self.latest = 0
        self.arrivals = 0
        self.held = []  # heap of (time, arrival, text)
        self.by_text = {}  # text -> sorted (time, arrival) of its held alerts
        self.repeated = set()  # arrivals

    def _show_before(self, limit):
        out = []
        while self.held and self.held[0][0] < limit:
            time, arrival, text = heappop(self.held)
            if arrival in self.repeated:
                self.repeated.remove(arrival)
            else:
                out.append(text)
            same = self.by_text[text]
            same.pop(0)  # alerts leave in order of time, so it is this one
            if not same:
                del self.by_text[text]
        return out

    def receive(self, time: int, text: str) -> list[str]:
        alert = (time, self.arrivals)
        self.arrivals += 1
        heappush(self.held, (*alert, text))
        same = self.by_text.setdefault(text, [])
        at = bisect_left(same, alert)
        for other in same[max(0, at - 1):at + 1]:
            if abs(other[0] - time) <= self.window:
                self.repeated.update((other[1], alert[1]))
        insort(same, alert)
        self.latest = max(self.latest, time)
        return self._show_before(self.latest - self.delay - self.window)

    def close(self) -> list[str]:
        return self._show_before(float("inf"))

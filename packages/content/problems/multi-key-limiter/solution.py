from collections import deque


class MultiLimiter:
    def __init__(self, limits: list[list[int]]):
        self.limits = limits
        self.accepted = [{} for _ in limits]  # per property: value -> times

    def allow(self, time: int, keys: list[int]) -> bool:
        for (most, window), accepted, key in zip(self.limits, self.accepted, keys):
            times = accepted.get(key)
            if times is None:
                continue
            while times and times[0] <= time - window:
                times.popleft()
            if len(times) >= most:
                return False
        for accepted, key in zip(self.accepted, keys):
            accepted.setdefault(key, deque()).append(time)
        return True

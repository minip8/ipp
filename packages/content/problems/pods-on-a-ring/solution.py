from bisect import bisect_left, bisect_right, insort


class PodRouter:
    def __init__(self, points: list[list[int]]):
        self.points = points
        self.healthy = list(range(len(points)))  # sorted
        self.ring = sorted((at, pod) for pod, places in enumerate(points) for at in places)  # healthy pods only
        self.last = -1

    def setStatus(self, pod: int, status: str) -> None:
        i = bisect_left(self.healthy, pod)
        was_up = i < len(self.healthy) and self.healthy[i] == pod
        if was_up == (status == "healthy"):
            return
        if was_up:
            del self.healthy[i]
            for at in self.points[pod]:
                del self.ring[bisect_left(self.ring, (at, pod))]
        else:
            self.healthy.insert(i, pod)
            for at in self.points[pod]:
                insort(self.ring, (at, pod))

    def next(self) -> int:
        if not self.healthy:
            return -1
        i = bisect_right(self.healthy, self.last)
        self.last = self.healthy[i % len(self.healthy)]
        return self.last

    def route(self, key: int) -> int:
        if not self.ring:
            return -1
        i = bisect_left(self.ring, (key, -1))
        return self.ring[i % len(self.ring)][1]

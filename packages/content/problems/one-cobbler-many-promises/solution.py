import heapq


class Workbench:
    def __init__(self, repairs: list[list[int]]):
        self.delay = 0
        done = 0       # when the work so far ends if nothing is given up
        accepted = []  # minutes of the repairs kept on time, negated: the longest is on top
        work = 0       # their sum
        for minutes, promised in sorted(repairs, key=lambda r: r[1]):
            done += minutes
            self.delay = max(self.delay, done - promised)
            heapq.heappush(accepted, -minutes)
            work += minutes
            if work > promised:
                work += heapq.heappop(accepted)
        self.on_time = len(accepted)

    def allOnTime(self) -> bool:
        return self.delay == 0

    def worstDelay(self) -> int:
        return self.delay

    def mostOnTime(self) -> int:
        return self.on_time

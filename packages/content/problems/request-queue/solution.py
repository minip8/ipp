from collections import deque


class Solution:
    def completionTimes(self, arrivals: list[int], durations: list[int], capacity: int) -> list[int]:
        in_system: deque[int] = deque()  # finish times of the request in service and those waiting
        last_finish = 0
        out = []
        for t, d in zip(arrivals, durations):
            while in_system and in_system[0] <= t:
                in_system.popleft()
            if in_system and len(in_system) - 1 >= capacity:
                out.append(-1)
                continue
            last_finish = max(t, last_finish) + d
            in_system.append(last_finish)
            out.append(last_finish)
        return out

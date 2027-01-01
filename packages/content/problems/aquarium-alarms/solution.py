from collections import deque


class AlarmDesk:
    def __init__(self):
        self.last = deque()  # (time, tank) within 900 seconds
        self.hour = 0
        self.levels = [0, 0, 0]
        self.minutes = {}  # clock minute -> alarms

    def _enter_hour(self, time: int) -> None:
        if time // 3600 != self.hour:
            self.hour = time // 3600
            self.levels = [0, 0, 0]

    def alarm(self, time: int, tank: int, level: int) -> None:
        self.last.append((time, tank))
        self._enter_hour(time)
        self.levels[level - 1] += 1
        self.minutes[time // 60] = self.minutes.get(time // 60, 0) + 1

    def recent(self, time: int) -> list[int]:
        while self.last and self.last[0][0] <= time - 900:
            self.last.popleft()
        return [tank for _, tank in self.last]

    def thisHour(self, time: int) -> list[int]:
        self._enter_hour(time)
        return list(self.levels)

    def busier(self, time: int) -> list[int]:
        first = time // 60 - 14
        count = [self.minutes.get(first + i, 0) for i in range(15)]
        wait, open_ = [0] * 15, []
        for i, c in enumerate(count):
            while open_ and count[open_[-1]] < c:
                j = open_.pop()
                wait[j] = i - j
            open_.append(i)
        return wait

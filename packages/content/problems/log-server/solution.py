from collections import deque


class LogServer:
    WINDOW = 3600

    def __init__(self, m: int):
        self.m = m
        self.recent: deque[tuple[int, int]] = deque()  # (timestamp, id) of the logs in the last hour

    def recordLog(self, logId: int, timestamp: int) -> None:
        self.recent.append((timestamp, logId))
        while self.recent[0][0] <= timestamp - self.WINDOW:
            self.recent.popleft()

    def getLogs(self) -> list[int]:
        k = min(self.m, len(self.recent))
        return [self.recent[i][1] for i in range(len(self.recent) - k, len(self.recent))]

    def getLogCount(self) -> int:
        return len(self.recent)

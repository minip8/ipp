from collections import deque


class RollingStats:
    def __init__(self, window: int):
        self.window = window
        self.values = deque()
        self.sum = 0
        self.squares = 0

    def add(self, value: int) -> list[int]:
        self.values.append(value)
        self.sum += value
        self.squares += value * value
        if len(self.values) > self.window:
            old = self.values.popleft()
            self.sum -= old
            self.squares -= old * old
        n = len(self.values)
        return [self.sum // n, (n * self.squares - self.sum * self.sum) // (n * n)]

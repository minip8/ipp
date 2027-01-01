class TargetWatch:
    def __init__(self, target: int, k: int):
        self.target = target
        self.k = k
        self.run = 0  # target readings in a row up to now, never above k

    def add(self, reading: int) -> bool:
        self.run = min(self.run + 1, self.k) if reading == self.target else 0
        return self.run == self.k

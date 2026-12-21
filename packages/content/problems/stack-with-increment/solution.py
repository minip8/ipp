class IncrementStack:
    def __init__(self, maxSize: int):
        self.max_size = maxSize
        self.stack: list[int] = []
        self.inc: list[int] = []  # inc[i]: still owed to every element at index <= i

    def push(self, x: int) -> None:
        if len(self.stack) < self.max_size:
            self.stack.append(x)
            self.inc.append(0)

    def pop(self) -> int:
        if not self.stack:
            return -1
        owed = self.inc.pop()
        if self.inc:
            self.inc[-1] += owed
        return self.stack.pop() + owed

    def increment(self, k: int, val: int) -> None:
        i = min(k, len(self.stack)) - 1
        if i >= 0:
            self.inc[i] += val

from collections import deque


class LiftGate:
    def __init__(self):
        self.repeated = {}  # pass -> has it had more than one ride?
        self.waiting = deque()  # every pass once, by first ride; repeated ones are dropped late

    def scan(self, passes: list[int]) -> None:
        for p in passes:
            if p in self.repeated:
                self.repeated[p] = True
            else:
                self.repeated[p] = False
                self.waiting.append(p)

    def first(self) -> int:
        while self.waiting and self.repeated[self.waiting[0]]:
            self.waiting.popleft()
        return self.waiting[0] if self.waiting else -1

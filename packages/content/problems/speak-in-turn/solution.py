import threading
from typing import Callable


class Turns:
    def __init__(self, n: int, last: int):
        self.n = n
        self.last = last
        self.next = 0
        lock = threading.Lock()
        self.mine = [threading.Condition(lock) for _ in range(n)]  # thread i sleeps on mine[i]

    def run(self, id: int, say: Callable[[int], None]) -> None:
        for k in range(id, self.last + 1, self.n):
            with self.mine[id]:
                while self.next != k:
                    self.mine[id].wait()
                say(k)
                self.next = k + 1
                self.mine[self.next % self.n].notify()

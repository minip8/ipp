from typing import Callable, Protocol


class Request(Protocol):  # given: the tests pass objects with these methods
    def isDone(self) -> bool: ...
    def join(self) -> int: ...


class Solution:
    def totalPages(self, boxes: list[int], clerks: int,
                   start: Callable[[int, int], Request],
                   wait: Callable[[int], None]) -> int:
        total = 0
        started = [0] * len(boxes)
        open_requests = [[] for _ in boxes]
        while True:
            for a in range(len(boxes)):
                still_open = []
                for request in open_requests[a]:
                    if request.isDone():
                        total += max(0, request.join())  # -1 is a missing box
                    else:
                        still_open.append(request)
                while len(still_open) < clerks and started[a] < boxes[a]:
                    still_open.append(start(a, started[a]))
                    started[a] += 1
                open_requests[a] = still_open
            if not any(open_requests):
                return total
            wait(1)

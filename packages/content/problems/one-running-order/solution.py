import heapq


class RunningOrder:
    def __init__(self, lists: list[list[int]]):
        after = {act: [] for acts in lists for act in acts}
        waiting = dict.fromkeys(after, 0)  # act -> how many acts must still come before it
        for acts in lists:
            for a, b in zip(acts, acts[1:]):
                after[a].append(b)
                waiting[b] += 1
        ready = [act for act, n in waiting.items() if n == 0]
        heapq.heapify(ready)
        self.order, self.only = [], True
        while ready:
            if len(ready) > 1:
                self.only = False
            act = heapq.heappop(ready)
            self.order.append(act)
            for b in after[act]:
                waiting[b] -= 1
                if waiting[b] == 0:
                    heapq.heappush(ready, b)
        if len(self.order) < len(after):
            self.order, self.only = [], False

    def merged(self) -> list[int]:
        return self.order

    def isOnly(self) -> bool:
        return self.only

import heapq


class Solution:
    def schedule(self, release: list[int], duration: list[int], dependencies: list[list[int]]) -> list[int]:
        n = len(release)
        waiting_on = [0] * n                      # unfinished dependencies per process
        dependents: list[list[int]] = [[] for _ in range(n)]
        for a, b in dependencies:
            waiting_on[a] += 1
            dependents[b].append(a)
        available = [(release[i], i) for i in range(n) if waiting_on[i] == 0]
        heapq.heapify(available)
        time, order = 0, []
        while available:
            r, i = heapq.heappop(available)
            time = max(time, r) + duration[i]     # idle until its release if it is in the future
            order.append(i)
            for a in dependents[i]:
                waiting_on[a] -= 1
                if waiting_on[a] == 0:
                    heapq.heappush(available, (release[a], a))
        return order if len(order) == n else []

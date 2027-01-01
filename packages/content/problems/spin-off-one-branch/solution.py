class Solution:
    def closestSplit(self, parent: list[int], staff: list[int]) -> int:
        n = len(parent)
        waiting = [0] * n  # units directly below that have not been added up yet
        for p in parent[1:]:
            waiting[p] += 1
        people = list(staff)  # with everything below, once nothing is waiting
        total = sum(staff)
        best = total
        ready = [i for i in range(1, n) if not waiting[i]]
        while ready:
            unit = ready.pop()
            best = min(best, abs(total - 2 * people[unit]))
            boss = parent[unit]
            people[boss] += people[unit]
            waiting[boss] -= 1
            if boss and not waiting[boss]:
                ready.append(boss)
        return best

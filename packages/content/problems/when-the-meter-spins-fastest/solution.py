from collections import defaultdict


class Solution:
    def peakTimes(self, runs: list[list[int]]) -> list[int]:
        changes = defaultdict(int)  # second -> change in load
        for on, off, watts in runs:
            changes[on] += watts
            changes[off] -= watts
        load = peak = 0
        loads = []  # (second, load from then until the next change)
        for second in sorted(changes):
            load += changes[second]
            peak = max(peak, load)
            loads.append((second, load))
        answer = [peak]
        is_open = False
        for second, load in loads:
            if (load == peak) != is_open:
                answer.append(second)
                is_open = not is_open
        return answer

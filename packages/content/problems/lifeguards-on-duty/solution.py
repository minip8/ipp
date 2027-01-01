from bisect import bisect_left
from collections import defaultdict


class Solution:
    def timeline(self, shifts: list[list[int]]) -> list[list[int]]:
        changes = defaultdict(list)
        for guard, start, end in shifts:
            changes[start].append((guard, 1))
            changes[end].append((guard, -1))
        times = sorted(changes)
        running = defaultdict(int)  # guard -> shifts running now
        on_duty = []  # sorted guards with a running shift
        answer = []
        for now, following in zip(times, times[1:]):
            for guard, change in changes[now]:
                running[guard] += change
            for guard in {guard for guard, _ in changes[now]}:
                at = bisect_left(on_duty, guard)
                listed = at < len(on_duty) and on_duty[at] == guard
                if running[guard] and not listed:
                    on_duty.insert(at, guard)
                elif not running[guard] and listed:
                    on_duty.pop(at)
            answer.append([now, following] + on_duty)
        return answer

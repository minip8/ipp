class Solution:
    def earliestStart(self, shifts: list[list[int]], k: int, d: int) -> int:
        changes = {}  # time -> change in the number of lifeguards
        guard = until = -1
        for who, start, end in sorted(shifts):
            if who != guard:
                guard, until = who, -1
            start = max(start, until)  # keep only the part this lifeguard has not covered yet
            if start < end:
                changes[start] = changes.get(start, 0) + 1
                changes[end] = changes.get(end, 0) - 1
                until = end

        count, since = 0, -1  # since: where the current good stretch began, or -1
        for time in sorted(changes):
            count += changes[time]
            if count >= k:
                if since < 0:
                    since = time
            elif since >= 0:
                if time - since >= d:
                    return since
                since = -1
        return -1

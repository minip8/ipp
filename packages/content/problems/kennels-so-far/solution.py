class Solution:
    def kennelsNeeded(self, stays: list[list[int]]) -> list[int]:
        days = sorted({day for stay in stays for day in stay})
        at = {day: i for i, day in enumerate(days)}
        size = 1
        while size < len(days):
            size *= 2
        # Segment tree with the days as leaves size, size + 1, ...; the children of i are 2i and 2i + 1.
        added = [0] * (2 * size)  # to the whole range of a node
        best = [0] * (2 * size)  # largest value inside the range of a node
        answer = []
        for arrive, leave in stays:
            first, end = at[arrive] + size, at[leave] + size
            left, right = first, end
            while left < right:
                if left & 1:
                    added[left] += 1
                    best[left] += 1
                    left += 1
                if right & 1:
                    right -= 1
                    added[right] += 1
                    best[right] += 1
                left //= 2
                right //= 2
            for node in (first, end - 1):
                while node > 1:
                    node //= 2
                    best[node] = added[node] + max(best[2 * node], best[2 * node + 1])
            answer.append(best[1])
        return answer

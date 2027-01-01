from collections import Counter


class Solution:
    def longestStretch(self, plays: list[int]) -> int:
        m = min(Counter(plays).values())
        count = dict.fromkeys(plays, 0)
        best = start = 0
        for end, song in enumerate(plays):
            count[song] += 1
            while count[song] > m:
                count[plays[start]] -= 1
                start += 1
            best = max(best, end - start + 1)
        return best

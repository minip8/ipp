class Solution:
    def withoutRepeat(self, played: list[int], ranges: list[list[int]]) -> list[bool]:
        latest = {}  # song -> last position so far
        start = []  # start[i]: smallest first for which [first, i] has no repeat
        first = 0
        for i, song in enumerate(played):
            first = max(first, latest.get(song, -1) + 1)
            latest[song] = i
            start.append(first)
        return [a >= start[b] for a, b in ranges]

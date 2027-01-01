from collections import Counter
from heapq import nsmallest


class ChessClub:
    def __init__(self, members: int, pairs: list[list[int]]):
        self.opponents = [set() for _ in range(members)]
        for a, b in pairs:
            self.play(a, b)

    def play(self, a: int, b: int) -> bool:
        if a == b or b in self.opponents[a]:
            return False
        self.opponents[a].add(b)
        self.opponents[b].add(a)
        return True

    def shared(self, a: int, b: int) -> int:
        return len(self.opponents[a] & self.opponents[b])

    def suggest(self, member: int, count: int) -> list[int]:
        played = self.opponents[member]
        score = Counter()  # somebody is reached once per shared opponent
        for middle in played:
            score.update(self.opponents[middle])
        found = [(-n, other) for other, n in score.items() if other != member and other not in played]
        return [other for _, other in nsmallest(count, found)]

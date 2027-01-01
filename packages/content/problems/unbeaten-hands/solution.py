from collections import Counter


class Solution:
    KINDS = [(1, 1, 1, 1, 1), (2, 1, 1, 1), (2, 2, 1), (3, 1, 1), "straight", "flush", (3, 2), (4, 1), "straight flush"]

    def unbeaten(self, hands: list[list[str]]) -> list[int]:
        keys = [self.key(hand) for hand in hands]
        best = max(keys)
        return [i for i, key in enumerate(keys) if key == best]

    def key(self, hand):
        """A better hand has a larger key, and equally good hands have the same key."""
        counts = Counter("23456789TJQKA".index(card[0]) + 2 for card in hand)
        ranks = sorted(counts, key=lambda r: (counts[r], r), reverse=True)
        kind = tuple(counts[r] for r in ranks)
        if len(ranks) == 5:
            if ranks == [14, 5, 4, 3, 2]:
                ranks = [5, 4, 3, 2, 1]
            straight = ranks[0] - ranks[4] == 4
            flush = len({card[1] for card in hand}) == 1
            if straight or flush:
                kind = "straight flush" if straight and flush else "straight" if straight else "flush"
        return self.KINDS.index(kind), ranks

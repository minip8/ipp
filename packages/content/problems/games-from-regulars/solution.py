from collections import Counter


class Solution:
    def suggest(self, regulars: list[list[str]], played: list[str]) -> list[str]:
        known = set(played)
        count = Counter()
        for games in regulars:
            games = set(games)
            if known <= games:
                count.update(games - known)
        return sorted(count, key=lambda g: (-count[g], g))

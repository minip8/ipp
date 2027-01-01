from itertools import groupby


class Solution:
    def possibleWords(self, typed: str, dictionary: list[str]) -> list[str]:
        def runs_of(s):
            return [(letter, len(list(run))) for letter, run in groupby(s)]

        screen = runs_of(typed)
        possible = {}  # a dict keeps the order and drops repeats
        for word in dictionary:
            if len(word) > len(typed):
                continue
            runs = runs_of(word)
            if len(runs) == len(screen) and all(a == b and n <= m for (a, n), (b, m) in zip(runs, screen)):
                possible[word] = True
        return list(possible)

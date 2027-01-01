from bisect import bisect_right
from collections import Counter, defaultdict
from itertools import accumulate


class NextWords:
    def __init__(self, sentences: list[str]):
        counts = defaultdict(Counter)
        for sentence in sentences:
            words = sentence.split(" ")
            for a, b in zip(words, words[1:]):
                counts[a][b] += 1
        self.ranked = {}
        self.up_to = {}  # sightings of ranked[word][0..i] together
        for word, seen in counts.items():
            ranked = sorted(seen, key=lambda w: (-seen[w], w))
            self.ranked[word] = ranked
            self.up_to[word] = list(accumulate(seen[w] for w in ranked))

    def predict(self, word: str) -> str:
        return self.ranked[word][0] if word in self.ranked else ""

    def top(self, word: str, k: int) -> list[str]:
        return self.ranked.get(word, [])[:k]

    def sample(self, word: str, r: int) -> str:
        if word not in self.ranked:
            return ""
        up_to = self.up_to[word]
        return self.ranked[word][bisect_right(up_to, r % up_to[-1])]

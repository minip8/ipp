class Solution:
    def lineStarts(self, words: list[str], line: list[str], gap: int) -> list[int]:
        m = len(line)
        places = {}  # word -> its positions in the line, first to last
        for j, word in enumerate(line):
            places.setdefault(word, []).append(j)
        # nearest[j]: smallest index after i from which line[j:] can be matched.
        nearest = [len(words) + gap] * m
        starts = []
        for i in range(len(words) - 1, -1, -1):
            # First to last, so that nearest[j + 1] is still about indices after i.
            for j in places.get(words[i], ()):
                if j == m - 1 or nearest[j + 1] <= i + gap:
                    nearest[j] = i
            if nearest[0] == i:
                starts.append(i)
        starts.reverse()
        return starts

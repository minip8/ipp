class AnagramBook:
    def __init__(self, words: list[str], points: list[int]):
        self.top = {}  # sorted letters -> (-score, word), so the smaller pair is the better word
        for word in words:
            score = sum(i * points[ord(c) - ord("a")] for i, c in enumerate(word, 1))
            key = "".join(sorted(word))
            entry = (-score, word)
            if key not in self.top or entry < self.top[key]:
                self.top[key] = entry

    def best(self, letters: str) -> str:
        entry = self.top.get("".join(sorted(letters)))
        return entry[1] if entry else ""

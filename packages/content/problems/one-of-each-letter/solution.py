class Solution:
    def chooseWords(self, words: list[str]) -> list[int]:
        first = {}  # letters as bits -> first word with exactly these letters
        for i, word in enumerate(words):
            letters = 0
            for c in word:
                letters |= 1 << (ord(c) - ord("a"))
            if letters.bit_count() == len(word):
                first.setdefault(letters, i)
        sets = list(first.items())
        later = [0] * (len(sets) + 1)  # all letters of the sets from i on
        for i in range(len(sets) - 1, -1, -1):
            later[i] = later[i + 1] | sets[i][0]

        best, best_tiles = [], 0
        chosen, seen = [], set()

        # Taking a word is tried before leaving it out, so choices come up in the order of the tie rule.
        def search(i: int, used: int) -> None:
            nonlocal best, best_tiles
            tiles = used.bit_count()
            if tiles > best_tiles:
                best, best_tiles = chosen[:], tiles
            if (used | later[i]).bit_count() <= best_tiles or (i, used) in seen:
                return
            seen.add((i, used))
            letters, index = sets[i]
            if not letters & used:
                chosen.append(index)
                search(i + 1, used | letters)
                chosen.pop()
            search(i + 1, used)

        search(0, 0)
        return best

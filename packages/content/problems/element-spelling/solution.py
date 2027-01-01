class Solution:
    def countSpellings(self, word: str, symbols: list[str]) -> int:
        MOD = 1_000_000_007
        known = {s.lower() for s in symbols}
        word = word.lower()
        before, ways = 0, 1  # spellings of the prefixes one letter shorter and of the current length
        for i, letter in enumerate(word):
            longer = ways if letter in known else 0
            if i and word[i - 1:i + 1] in known:
                longer += before
            before, ways = ways, longer % MOD
        return ways

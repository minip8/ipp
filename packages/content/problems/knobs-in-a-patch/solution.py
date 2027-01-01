class Solution:
    def readKnobs(self, words: list[int], knobs: list[list[int]]) -> list[int]:
        return [words[word] >> offset & (1 << width) - 1 for word, offset, width in knobs]

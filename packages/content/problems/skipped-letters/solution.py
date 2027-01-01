class Solution:
    def fits(self, word: str, label: str) -> bool:
        at = skip = 0  # place in the word; the number being read
        for c in label:
            if c.isdigit():
                if c == "0" and skip == 0:
                    return False
                skip = skip * 10 + int(c)
                if at + skip > len(word):
                    return False
            else:
                at += skip
                skip = 0
                if at == len(word) or word[at] != c:
                    return False
                at += 1
        return at + skip == len(word)

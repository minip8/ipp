class Solution:
    def hiddenWord(self, serial: str) -> str:
        n = int(serial)
        letters = []
        while n:
            n, digit = divmod(n, 16)
            if 2 <= digit <= 9:
                return "-"
            letters.append("OI????????ABCDEF"[digit])
        return "".join(reversed(letters))

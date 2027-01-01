class Solution:
    def countPieces(self, lamps: str) -> int:
        total = run = 0
        before = ""
        for lamp in lamps:
            run = run + 1 if lamp == before else 1
            total += run  # pieces that end at this lamp
            before = lamp
        return total % (10**9 + 7)

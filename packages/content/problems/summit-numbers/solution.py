class Summits:
    def isSummit(self, n: int, base: int) -> bool:
        digits = []
        while n:
            n, digit = divmod(n, base)
            digits.append(digit)
        if 0 in digits or len(set(digits)) < len(digits):
            return False
        return all(digits[i - 1] < digits[i] > digits[i + 1] for i in range(1, len(digits) - 1))

    def count(self, base: int) -> int:
        m = base - 1  # digits other than zero
        # Three digits: the largest goes in the middle, the other two either way round.
        # Four digits: two neighbouring inner digits cannot both be the larger one.
        return m + m * (m - 1) + m * (m - 1) * (m - 2) // 3

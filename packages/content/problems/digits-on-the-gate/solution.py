class Solution:
    def largestLeft(self, digits: str) -> str:
        if digits.count("2") % 2:
            i = digits.rfind("2")
            digits = digits[:i] + digits[i + 1:]
        if digits.count("1") % 2:
            i = digits.find("1")
            digits = digits[:i] + digits[i + 1:]
        return digits

class Solution:
    def expressions(self, n: int, target: int) -> list[str]:
        found = []

        def go(digit, text, total, last):
            """`text` ends with `digit`; its value is `total`, of which `last` is the signed last number."""
            if digit == n:
                if total == target:
                    found.append(text)
                return
            d = digit + 1
            go(d, f"{text}+{d}", total + d, d)
            go(d, f"{text}-{d}", total - d, -d)
            longer = last * 10 + (d if last > 0 else -d)
            go(d, f"{text}{d}", total - last + longer, longer)

        go(1, "-1", -1, -1)
        go(1, "1", 1, 1)
        return found

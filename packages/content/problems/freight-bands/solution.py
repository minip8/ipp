from collections import Counter


class Solution:
    def freight(self, country: str, order: list[str], tariff: list[str]) -> int:
        wanted = Counter()
        for line in order:
            product, quantity = line.split()
            wanted[product] += int(quantity)
        uncovered = sum(wanted.values())
        total = 0
        for line in tariff:
            where, product, first, last, kind, cents = line.split()
            if where != country or product not in wanted:
                continue
            quantity = wanted[product]
            end = quantity if last == "*" else min(quantity, int(last))
            units = end - int(first) + 1
            if units > 0:
                uncovered -= units
                total += int(cents) * (units if kind == "each" else 1)
        return -1 if uncovered else total

from bisect import bisect_right


class Solution:
    def dailyTotals(self, sales: list[list[int]], rates: list[list[int]]) -> list[list[int]]:
        by_currency = {}  # currency -> (starts, rates), sorted by start
        for currency, start, rate in sorted(rates):
            starts, values = by_currency.setdefault(currency, ([], []))
            starts.append(start)
            values.append(rate)

        sums = {}  # day -> total in ten-thousandths of a cent
        for day, currency, amount in sales:
            if currency not in by_currency:
                continue
            starts, values = by_currency[currency]
            i = bisect_right(starts, day)
            if i:
                sums[day] = sums.get(day, 0) + amount * values[i - 1]
        return [[day, (sums[day] + 5000) // 10000] for day in sorted(sums)]

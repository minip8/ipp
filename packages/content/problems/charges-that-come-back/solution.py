from datetime import date


class Solution:
    def findRecurring(self, charges: list[list[str]]) -> list[list[str]]:
        # first[m] is the day number of the 1st of month m, counted from January 2000.
        first = [date(2000 + m // 12, m % 12 + 1, 1).toordinal() for m in range(1202)]
        groups = {}
        for day, merchant, amount, currency in charges:
            month = (int(day[:4]) - 2000) * 12 + int(day[5:7]) - 1
            groups.setdefault((merchant, int(amount), currency), {})[first[month] + int(day[8:]) - 1] = month

        rows = []
        for (merchant, amount, currency), months in sorted(groups.items()):
            if len(months) < 3:
                continue
            best = (2, 0, 0)  # (number of dates, -step, -first date)
            for rank, step in enumerate((1, 7)):
                for start in months:
                    if start - step not in months:
                        end = start + step
                        while end in months:
                            end += step
                        best = max(best, ((end - start) // step, -rank, -start))
            broken = {}  # day of the month -> first month missing from the latest chain for that day
            for start, month in sorted(months.items()):
                offset = start - first[month]
                if month < broken.get(offset, 0):
                    continue  # an earlier chain for the same day contains this date
                m = month + 1
                while m < 1200 and min(first[m] + offset, first[m + 1] - 1) in months:
                    m += 1
                broken[offset] = m
                best = max(best, (m - month, -2, -start))
            count, rank, start = best
            if count >= 3:
                step = ("daily", "weekly", "monthly")[-rank]
                rows.append([merchant, str(amount), currency, step, date.fromordinal(-start).isoformat(), str(count)])
        return rows

class Solution:
    def dailyTotals(self, dates: list[list[str]], levels: list[list[int]]) -> list[int]:
        change = {}  # (month, day) -> how much the total changes on that date
        total = 0
        for days, readings in zip(dates, levels):
            before = readings[0]
            total += before
            for day, litres in zip(days, readings):
                month, dom = day.split("/")
                key = (int(month), int(dom))
                change[key] = change.get(key, 0) + litres - before
                before = litres
        answer = []
        for key in sorted(change):
            total += change[key]
            answer.append(total)
        return answer

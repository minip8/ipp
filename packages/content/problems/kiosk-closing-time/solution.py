class Solution:
    def closingTimes(self, lines: list[str]) -> list[int]:
        result = []
        reading = False
        hours = balance = highest = best = 0
        for line in lines:
            for word in line.split():
                if word == "open":
                    reading = True
                    hours = balance = highest = best = 0
                elif not reading:
                    continue
                elif word == "shut":
                    result.append(best)
                    reading = False
                elif word == "busy":
                    hours += 1
                    balance += 1
                    if balance > highest:
                        highest, best = balance, hours
                elif word == "quiet":
                    hours += 1
                    balance -= 1
                else:
                    reading = False
        return result

import re
from datetime import date


class Solution:
    MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

    def payQuestions(self, text: str, limit: int) -> list[int]:
        people = self.read(text)
        if not people:
            return [0, -1, -1]
        richer = sum(cents > limit * 100 for _, cents in people.values())
        first = min((start, id) for id, (start, _) in people.items())[1]
        salaries = sorted({cents for _, cents in people.values()})
        second = -1
        if len(salaries) > 1:
            second = min(id for id, (_, cents) in people.items() if cents == salaries[-2])
        return [richer, first, second]

    def read(self, text):
        """id -> (start, salary in cents)"""
        header, *rows = text.split("\n")
        separator = "\t" if "\t" in header else ","
        names = [name.strip(" ").lower() for name in header.split(separator)]
        idAt, startAt, salaryAt = names.index("id"), names.index("start"), names.index("salary")
        people = {}
        for row in rows:
            cells = [cell.strip(" ") for cell in row.split(separator)]
            if len(cells) != len(names) or not re.fullmatch(r"[0-9]{1,9}", cells[idAt]):
                continue
            start, cents = self.readDate(cells[startAt]), self.readSalary(cells[salaryAt])
            if start is not None and cents is not None:
                people[int(cells[idAt])] = (start, cents)
        return people

    def readSalary(self, cell):
        m = re.fullmatch(r"(?:(?:\$|EUR|GBP) *)?([0-9]{1,9})(?:\.([0-9]{2}))?", cell)
        return int(m[1]) * 100 + int(m[2] or 0) if m else None

    def readDate(self, cell):
        if m := re.fullmatch(r"([0-9]{4})-([0-9]{2})-([0-9]{2})", cell):
            return self.realDate(m[1], m[2], m[3])
        if m := re.fullmatch(r"([0-9]{1,2})/([0-9]{1,2})/([0-9]{4})", cell):
            return self.realDate(m[3], m[2], m[1]) or self.realDate(m[3], m[1], m[2])
        m = re.fullmatch(r"([0-9]{1,2}) ([A-Za-z]{3}) ([0-9]{4})", cell)
        if m and m[2].lower() in self.MONTHS:
            return self.realDate(m[3], self.MONTHS.index(m[2].lower()) + 1, m[1])
        return None

    def realDate(self, year, month, day):
        if not 1900 <= int(year) <= 2099:
            return None
        try:
            return date(int(year), int(month), int(day))
        except ValueError:
            return None

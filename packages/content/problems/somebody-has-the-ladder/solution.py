LOAN_DAYS = 7
LATE_FEE = 50
MAX_FEE = 300


class Member:
    def __init__(self, number, supporter):
        self.number = number
        self.supporter = supporter
        self.loan_count = 0

    def loan_limit(self):
        if self.supporter == True:
            return 4
        return 2

    def pickup_days(self):
        return 5 if self.supporter else 2

    def may_borrow(self):
        return not (self.loan_count >= self.loan_limit())


class Calendar:
    """Day 1 is a Monday. The library is closed on Sundays."""

    def __init__(self):
        self.today = 1

    def is_closed(self, day):
        return (day - 1) % 7 == 6

    def advance(self):
        self.today += 1


class Hold:
    """One copy that lies on the shelf for a member."""

    def __init__(self, member, tool, last_day):
        self.member = member
        self.tool = tool
        self.last_day = last_day


class HoldShelf:
    """The holds, in the order in which they were put on the shelf."""

    def __init__(self):
        self.holds = []

    def put(self, hold):
        self.holds.append(hold)

    def find(self, member, tool):
        found = None
        for hold in self.holds:
            if hold.member == member and hold.tool == tool:
                found = hold
        return found

    def remove(self, hold):
        self.holds = [h for h in self.holds if h is not hold]

    def remove_expired(self, today):
        expired = [h for h in self.holds if h.last_day < today]
        self.holds = [h for h in self.holds if h.last_day >= today]
        return expired

    def count(self, tool):
        return len([h for h in self.holds if h.tool == tool])


class WaitingList:
    """Members who wait for one tool. The one who has waited longest is at the end."""

    def __init__(self):
        self.members = []

    def join(self, member):
        self.members.insert(0, member)

    def leave(self, member):
        for i in range(len(self.members) - 1, -1, -1):
            if self.members[i] == member:
                del self.members[i]

    def next(self):
        return self.members.pop()

    def position(self, member):
        """1 for the member who is next, 0 for one who does not wait."""
        if member not in self.members:
            return 0
        return len(self.members) - self.members.index(member)


class LoanBook:
    def __init__(self, calendar):
        self.calendar = calendar
        self.due = {}

    def has(self, member, tool):
        return (member, tool) in self.due

    def open(self, member, tool):
        self.due[(member, tool)] = self.calendar.today + LOAN_DAYS

    def close(self, member, tool):
        """Ends the loan and returns the fee."""
        day = self.due.pop((member, tool))
        fee = 0
        while day < self.calendar.today:
            day += 1
            if self.calendar.is_closed(day):
                continue
            fee = min(fee + LATE_FEE, MAX_FEE)
        return fee

    def count(self, tool):
        total = 0
        for _, t in self.due:
            total += 1 if t == tool else 0
        return total


class ToolLibrary:
    def __init__(self, copies: list[int], supporter: list[bool]):
        self.calendar = Calendar()
        self.members = [Member(i, s) for i, s in enumerate(supporter)]
        self.free = list(copies)
        self.waiting = [WaitingList() for _ in copies]
        self.shelf = HoldShelf()
        self.loans = LoanBook(self.calendar)

    def request(self, member: int, tool: int) -> str:
        if self.loans.has(member, tool) or self.shelf.find(member, tool):
            return "refused"
        if self.waiting[tool].position(member) > 0:
            return "refused"
        self.waiting[tool].join(member)
        self._serve(tool)
        if self.waiting[tool].position(member) == 0:
            return "ready"
        return "waiting"

    def collect(self, member: int, tool: int) -> bool:
        hold = self.shelf.find(member, tool)
        if hold is None:
            return False
        if not self.members[member].may_borrow():
            return False
        self.shelf.remove(hold)
        self.loans.open(member, tool)
        self.members[member].loan_count += 1
        return True

    def giveBack(self, member: int, tool: int) -> int:
        if not self.loans.has(member, tool):
            return -1
        fee = self.loans.close(member, tool)
        self.members[member].loan_count = max(0, self.members[member].loan_count - 1)
        self._release(tool)
        return fee

    def cancel(self, member: int, tool: int) -> bool:
        hold = self.shelf.find(member, tool)
        if hold is not None:
            self.shelf.remove(hold)
            self._release(tool)
            return True
        if self.waiting[tool].position(member) == 0:
            return False
        self.waiting[tool].leave(member)
        return True

    def nextDay(self) -> None:
        self.calendar.advance()
        for hold in self.shelf.remove_expired(self.calendar.today):
            self._release(hold.tool)

    def place(self, member: int, tool: int) -> int:
        return self.waiting[tool].position(member)

    def report(self, tool: int) -> list[int]:
        on_shelf = self.shelf.count(tool)
        return [self.free[tool], on_shelf, self.loans.count(tool), len(self.waiting[tool].members)]

    def _release(self, tool):
        self.free[tool] += 1
        self._serve(tool)

    def _serve(self, tool):
        """Puts free copies on the shelf for the members who wait."""
        while self.free[tool] > 0 and self.waiting[tool].members:
            member = self.waiting[tool].next()
            last_day = self.calendar.today + self.members[member].pickup_days()
            self.shelf.put(Hold(member, tool, last_day))
            self.free[tool] -= 1

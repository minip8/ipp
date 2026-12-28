from collections import deque


class Team:
    def __init__(self):
        self.lots = deque()  # [hours, price], oldest first
        self.hours = self.cost = self.promised = 0


class RenderHours:
    def __init__(self, teams: int):
        self.teams = [Team() for _ in range(teams)]
        self.ids = set()
        self.requests = []
        self.returns = []

    def take(self, lots, hours):
        """Takes up to `hours` from the front."""
        pieces = []
        while hours and lots:
            front = lots[0]
            part = min(hours, front[0])
            pieces.append([part, front[1]])
            hours -= part
            front[0] -= part
            if not front[0]:
                lots.popleft()
        return pieces

    def request(self, id: int, team: int, hours: int) -> bool:
        if id in self.ids:
            return False
        self.ids.add(id)
        self.requests.append((id, team, hours))
        return True

    def giveBack(self, team: int, hours: int) -> bool:
        t = self.teams[team]
        if hours > t.hours - t.promised:
            return False
        t.promised += hours
        self.returns.append((team, hours))
        return True

    def settle(self, price: int) -> list[list[int]]:
        queue = deque()
        for team, hours in self.returns:
            t = self.teams[team]
            pieces = self.take(t.lots, hours)
            queue += pieces
            t.cost -= sum(h * p for h, p in pieces)
            t.hours -= hours
            t.promised -= hours
        report = []
        for id, team, hours in self.requests:
            t = self.teams[team]
            pieces = self.take(queue, hours)
            missing = hours - sum(h for h, _ in pieces)
            if missing:
                pieces.append([missing, price])
            cost = sum(h * p for h, p in pieces)
            t.lots += pieces
            t.hours += hours
            t.cost += cost
            report.append([id, cost])
        self.returns, self.requests = [], []
        return report

    def lots(self, team: int) -> list[list[int]]:
        return [list(lot) for lot in self.teams[team].lots]

    def average(self, team: int) -> int:
        t = self.teams[team]
        return t.cost // t.hours if t.hours else 0

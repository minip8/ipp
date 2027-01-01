class Volunteers:
    def __init__(self, n: int):
        self.badges = list(range(n))  # place -> badge
        self.place = {i: i for i in range(n)}  # badge -> place

    def raiseHand(self, badge: int) -> bool:
        if badge in self.place:
            return False
        self.place[badge] = len(self.badges)
        self.badges.append(badge)
        return True

    def lowerHand(self, badge: int) -> bool:
        if badge not in self.place:
            return False
        hole, last = self.place[badge], self.badges[-1]
        self.badges[hole] = last
        self.place[last] = hole
        self.badges.pop()
        del self.place[badge]  # last, so that it also works when badge == last
        return True

    def pick(self, draw: int) -> int:
        return self.badges[draw]

    def pickSeveral(self, draws: list[int]) -> list[int]:
        badges, picked = self.badges, []
        last = len(badges) - 1
        for draw in draws:
            picked.append(badges[draw])
            badges[draw], badges[last] = badges[last], badges[draw]
            last -= 1
        for draw in reversed(draws):
            last += 1
            badges[draw], badges[last] = badges[last], badges[draw]
        return picked

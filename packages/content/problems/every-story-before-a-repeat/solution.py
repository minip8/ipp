from heapq import heapify, heappop, heappush


class StoryNights:
    def __init__(self, titles: list[str], votes: list[int]):
        self.votes = dict(zip(titles, votes))
        self.told = set()  # in this round
        self.waiting = [(-count, title) for title, count in self.votes.items()]
        heapify(self.waiting)  # may also hold entries that are out of date
        self.later = []  # the same for the stories in self.told

    def tell(self) -> str:
        if len(self.told) == len(self.votes):
            self.told = set()
            self.waiting, self.later = self.later, []
        while True:
            entry = heappop(self.waiting)
            count, title = entry
            if title not in self.told and self.votes[title] == -count:
                break
        self.told.add(title)
        heappush(self.later, entry)
        return title

    def vote(self, title: str, count: int) -> None:
        self.votes[title] = count
        heappush(self.later if title in self.told else self.waiting, (-count, title))

from bisect import bisect_left, insort


class ChatStats:
    def __init__(self):
        self.contacts = {}
        self.ranking = []  # sorted (-circle, user) for every user with a contact

    def _add(self, user: int, people: list[int]) -> None:
        known = self.contacts.setdefault(user, set())
        before = len(known)
        known.update(people)
        if len(known) == before:
            return
        if before:
            del self.ranking[bisect_left(self.ranking, (-before, user))]
        insort(self.ranking, (-len(known), user))

    def send(self, sender: int, receivers: list[int]) -> None:
        self._add(sender, receivers)
        for receiver in receivers:
            self._add(receiver, [sender])

    def widest(self) -> int:
        return self.ranking[0][1] if self.ranking else -1

    def top(self, k: int) -> list[int]:
        return [user for _, user in self.ranking[:k]]

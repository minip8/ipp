from collections import deque


class Account:
    def __init__(self):
        self.balance = 0
        self.activity = 0
        self.changes = []  # (time, amount), in order of time


class Offer:
    def __init__(self, sender: int, receiver: int, amount: int, expires: int):
        self.sender = sender
        self.receiver = receiver
        self.amount = amount
        self.expires = expires
        self.pending = True


class CreditBook:
    def __init__(self, hold: int):
        self.hold = hold
        self.accounts = {}
        self.used = set()  # every id ever opened
        self.offers = []  # offer number n is at n - 1
        self.queue = deque()  # offers by expiry time; may contain accepted ones

    def open(self, time: int, id: int) -> bool:
        self._settle(time)
        if id in self.used:
            return False
        self.used.add(id)
        self.accounts[id] = Account()
        return True

    def deposit(self, time: int, id: int, amount: int) -> int:
        self._settle(time)
        if id not in self.accounts:
            return -1
        self._change(time, id, amount)
        self.accounts[id].activity += amount
        return self.accounts[id].balance

    def mostActive(self, time: int, k: int) -> list[int]:
        self._settle(time)
        return sorted(self.accounts, key=lambda id: (-self.accounts[id].activity, id))[:k]

    def offer(self, time: int, sender: int, receiver: int, amount: int) -> int:
        self._settle(time)
        if sender not in self.accounts or receiver not in self.accounts or sender == receiver:
            return -1
        if self.accounts[sender].balance < amount:
            return -1
        self._change(time, sender, -amount)
        offer = Offer(sender, receiver, amount, time + self.hold)
        self.offers.append(offer)
        self.queue.append(offer)
        return len(self.offers)

    def accept(self, time: int, id: int, number: int) -> bool:
        self._settle(time)
        if number > len(self.offers):
            return False
        offer = self.offers[number - 1]
        if not offer.pending or offer.receiver != id:
            return False
        offer.pending = False
        self._change(time, id, offer.amount)
        self.accounts[offer.sender].activity += offer.amount
        self.accounts[id].activity += offer.amount
        return True

    def merge(self, time: int, keep: int, gone: int) -> bool:
        self._settle(time)
        if keep not in self.accounts or gone not in self.accounts or keep == gone:
            return False
        into, old = self.accounts[keep], self.accounts.pop(gone)
        into.balance += old.balance
        into.activity += old.activity
        into.changes = sorted(into.changes + old.changes)
        for offer in self.queue:
            if offer.sender == gone:
                offer.sender = keep
            if offer.receiver == gone:
                offer.receiver = keep
        return True

    def balanceAt(self, time: int, id: int, at: int) -> int:
        self._settle(time)
        if id not in self.accounts:
            return -1
        balance = 0
        for when, amount in self.accounts[id].changes:
            if when > at:
                break
            balance += amount
        return balance

    def _settle(self, time: int) -> None:
        """Gives back every offer that expired up to `time`, dated at its expiry."""
        while self.queue and self.queue[0].expires <= time:
            offer = self.queue.popleft()
            if offer.pending:
                offer.pending = False
                self._change(offer.expires, offer.sender, offer.amount)

    def _change(self, time: int, id: int, amount: int) -> None:
        account = self.accounts[id]
        account.balance += amount
        account.changes.append((time, amount))

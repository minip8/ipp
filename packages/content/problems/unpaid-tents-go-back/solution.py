from collections import deque


class TentSale:
    def __init__(self, stock: int, patience: int, payTime: int):
        self.stock = stock
        self.patience = patience
        self.pay_time = payTime
        self.line = deque()  # (gives up at, buyer, ticket)
        self.reservations = deque()  # (goes back at, buyer, ticket)
        self.state = {}  # buyer -> (status, ticket); queue entries with another ticket are out of date
        self.tickets = 0

    def _enter(self, buyer, status, queue, end):
        self.tickets += 1
        self.state[buyer] = (status, self.tickets)
        queue.append((end, buyer, self.tickets))

    def _give_out(self, time):
        """A tent goes back at this time."""
        while self.line:
            end, buyer, ticket = self.line.popleft()
            if self.state.get(buyer) == ("waiting", ticket):
                if end >= time:
                    self._enter(buyer, "reserved", self.reservations, time + self.pay_time)
                    return
                del self.state[buyer]
        self.stock += 1

    def _advance(self, now):
        while self.reservations and self.reservations[0][0] <= now:
            end, buyer, ticket = self.reservations.popleft()
            if self.state.get(buyer) == ("reserved", ticket):
                del self.state[buyer]
                self._give_out(end)
        while self.line and self.line[0][0] <= now:
            _, buyer, ticket = self.line.popleft()
            if self.state.get(buyer) == ("waiting", ticket):
                del self.state[buyer]

    def join(self, time: int, buyer: int) -> bool:
        self._advance(time)
        if buyer in self.state:
            return False
        if self.stock:
            self.stock -= 1
            self._enter(buyer, "reserved", self.reservations, time + self.pay_time)
        else:
            self._enter(buyer, "waiting", self.line, time + self.patience)
        return True

    def pay(self, time: int, buyer: int) -> bool:
        if self.status(time, buyer) != "reserved":
            return False
        self.state[buyer] = ("paid", 0)
        return True

    def leave(self, time: int, buyer: int) -> bool:
        status = self.status(time, buyer)
        if status not in ("waiting", "reserved"):
            return False
        del self.state[buyer]
        if status == "reserved":
            self._give_out(time)
        return True

    def status(self, time: int, buyer: int) -> str:
        self._advance(time)
        return self.state.get(buyer, ("none", 0))[0]

    def inStock(self, time: int) -> int:
        self._advance(time)
        return self.stock

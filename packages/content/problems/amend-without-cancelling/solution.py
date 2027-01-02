from dataclasses import dataclass


# ---------------------------------------------------------------- messages

@dataclass
class Message:
    type: str
    client: str
    order_id: int
    symbol: str = ""
    side: str = ""
    price: int = 0
    quantity: int = 0


def encode(m: Message) -> str:
    fields = [m.type, m.client, str(m.order_id)]
    if m.type == "A":
        fields += [m.symbol, m.side, str(m.price), str(m.quantity)]
    if m.type == "M":
        fields += [str(m.price), str(m.quantity)]
    return "|".join(fields)


def is_number(text: str) -> bool:
    return text.removeprefix("-").isdigit()


def decode(text: str) -> Message | None:
    """The message, or None if the text is not a valid one."""
    f = text.split("|")
    if f[0] == "A" and len(f) == 7:
        if is_number(f[2]) and f[4] in ("buy", "sell") and is_number(f[5]) and is_number(f[6]):
            return Message("A", f[1], int(f[2]), f[3], f[4], int(f[5]), int(f[6]))
    if f[0] == "C" and len(f) == 3:
        if is_number(f[2]):
            return Message("C", f[1], int(f[2]))
    if f[0] == "M" and len(f) == 5:
        if is_number(f[2]) and is_number(f[3]) and is_number(f[4]):
            return Message("M", f[1], int(f[2]), price=int(f[3]), quantity=int(f[4]))
    return None


# ------------------------------------------------------------------ server

@dataclass
class Order:
    client: str
    order_id: int
    symbol: str
    side: str
    price: int
    quantity: int
    arrival: int  # of two orders at one price, the one with the lower number is served first


class Server:
    def __init__(self):
        self.orders = {}  # (client, order id) -> Order
        self.level_quantity = {}  # (symbol, side, price) -> total quantity of the orders there
        self.arrivals = 0

    def handle(self, text: str) -> str:
        """Carries out one request and returns the reply."""
        m = decode(text)
        if m is None:
            return "NO|bad message"
        if m.type == "A":
            return self._add(m)
        if m.type == "M":
            return self._modify(m)
        return self._cancel(m)

    def _add(self, m: Message) -> str:
        if (m.client, m.order_id) in self.orders:
            return "NO|duplicate order"
        if m.price <= 0:
            return "NO|bad price"
        if m.quantity <= 0:
            return "NO|bad quantity"
        self.arrivals += 1
        order = Order(m.client, m.order_id, m.symbol, m.side, m.price, m.quantity, self.arrivals)
        self.orders[(m.client, m.order_id)] = order
        self._change_level(order, order.quantity)
        return "OK"

    def _cancel(self, m: Message) -> str:
        order = self.orders.pop((m.client, m.order_id), None)
        if order is None:
            return "NO|unknown order"
        self._change_level(order, -order.quantity)
        return "OK"

    def _modify(self, m: Message) -> str:
        order = self.orders.get((m.client, m.order_id))
        if order is None:
            return "NO|unknown order"
        if m.price <= 0:
            return "NO|bad price"
        if m.quantity <= 0:
            return "NO|bad quantity"
        if m.price != order.price or m.quantity > order.quantity:
            self.arrivals += 1
            order.arrival = self.arrivals
        self._change_level(order, -order.quantity)
        order.price, order.quantity = m.price, m.quantity
        self._change_level(order, order.quantity)
        return "OK"

    def _change_level(self, order: Order, change: int) -> None:
        key = (order.symbol, order.side, order.price)
        self.level_quantity[key] = self.level_quantity.get(key, 0) + change

    def halt(self, symbol: str) -> None:
        """Drops all orders for the symbol. The clients are not told."""
        for key, order in list(self.orders.items()):
            if order.symbol == symbol:
                self._change_level(order, -order.quantity)
                del self.orders[key]

    def volume(self, symbol: str, side: str, price: int) -> int:
        return self.level_quantity.get((symbol, side, price), 0)

    def book(self, symbol: str, side: str) -> list[Order]:
        """The orders of one side, in the order in which they are served."""
        found = [o for o in self.orders.values() if o.symbol == symbol and o.side == side]
        sign = -1 if side == "buy" else 1
        return sorted(found, key=lambda o: (sign * o.price, o.arrival))


# ------------------------------------------------------------------ client

class Client:
    def __init__(self, name: str, send):
        self.name = name
        self.send = send  # sends a request to the server and returns the reply
        self.next_id = 1
        self.open = {}  # order id -> the Message that describes the order as it is now

    def add(self, symbol: str, side: str, price: int, quantity: int) -> int:
        """Returns the new order's id, or 0 if the server refused it."""
        m = Message("A", self.name, self.next_id, symbol, side, price, quantity)
        if self.send(encode(m)) != "OK":
            return 0
        self.next_id += 1
        self.open[m.order_id] = m
        return m.order_id

    def cancel(self, order_id: int) -> bool:
        reply = self.send(encode(Message("C", self.name, order_id)))
        if reply == "OK" or reply == "NO|unknown order":
            self.open.pop(order_id, None)
        return reply == "OK"

    def modify(self, order_id: int, price: int, quantity: int) -> bool:
        reply = self.send(encode(Message("M", self.name, order_id, price=price, quantity=quantity)))
        if reply == "OK":
            self.open[order_id].price = price
            self.open[order_id].quantity = quantity
        if reply == "NO|unknown order":
            self.open.pop(order_id, None)
        return reply == "OK"

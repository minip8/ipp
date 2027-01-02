# interview++ test harness for "amend-without-cancelling". Appended after the candidate's code in judged runs.
# Owns the wire between the candidate's clients and server, and returns what goes over it and what both sides hold.


class DeskCheck:
    def __init__(self, names):
        self.server = Server()
        self.wire = []
        self.clients = [Client(name, self._send) for name in names]

    def _send(self, text):
        reply = self.server.handle(text)
        self.wire.append(f"{text} -> {reply}")
        return reply

    def add(self, client, symbol, side, price, quantity):
        return self.clients[client].add(symbol, side, price, quantity)

    def cancel(self, client, orderId):
        return self.clients[client].cancel(orderId)

    def modify(self, client, orderId, price, quantity):
        return self.clients[client].modify(orderId, price, quantity)

    def raw(self, text):
        return self.server.handle(text)

    def halt(self, symbol):
        self.server.halt(symbol)

    def traffic(self):
        out, self.wire = self.wire, []
        return out

    def book(self, symbol, side):
        return [f"{o.client} {o.order_id}: {o.quantity} at {o.price}" for o in self.server.book(symbol, side)]

    def volume(self, symbol, side, price):
        return self.server.volume(symbol, side, price)

    def open(self, client):
        return [f"{i}: {m.side} {m.quantity} {m.symbol} at {m.price}"
                for i, m in sorted(self.clients[client].open.items())]

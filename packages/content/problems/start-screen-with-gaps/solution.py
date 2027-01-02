from typing import Protocol


class Net(Protocol):  # given: the tests pass an object with these methods
    def now(self) -> int: ...
    def send(self, service: str, key: str) -> int: ...
    def receive(self, until: int) -> tuple[int, int, dict[str, str]] | None:
        """The next reply as (ticket, status, fields), or None."""


class Solution:
    TRIES = 3
    LIMIT = 200  # ms for each try

    def startScreen(self, login: str, net: Net) -> dict[str, str]:
        status, member = self._look_up(net, {"member": login})["member"]
        if status != 200:
            return {"error": "unknown member" if status == 404 else "try again later"}
        found = self._look_up(net, {"card": member["id"], "pool": member["id"]})
        return {
            "name": member["name"],
            "card": self._show(found["card"], "last4"),
            "pool": self._show(found["pool"], "title"),
        }

    def _show(self, result: tuple[int, dict[str, str]], field: str) -> str:
        status, fields = result
        if status == 200:
            return fields[field]
        return "none" if status == 404 else "unavailable"

    def _look_up(self, net: Net, keys: dict[str, str]) -> dict[str, tuple[int, dict[str, str]]]:
        """Asks all these services at the same time. Gives (status, fields) for each, with status 0 for a failure."""
        results = {}
        running = {}  # ticket -> (service, number of this try, deadline)

        def send(service, attempt):
            running[net.send(service, keys[service])] = (service, attempt, net.now() + self.LIMIT)

        def failed(service, attempt):
            if attempt < self.TRIES:
                send(service, attempt + 1)
            else:
                results[service] = (0, {})

        for service in keys:
            send(service, 1)
        while running:
            reply = net.receive(min(deadline for _, _, deadline in running.values()))
            if reply is None:
                for ticket, (service, attempt, deadline) in list(running.items()):
                    if deadline <= net.now():
                        del running[ticket]
                        failed(service, attempt)
                continue
            ticket, status, fields = reply
            if ticket not in running:
                continue  # the reply to a try that was given up
            service, attempt, _ = running.pop(ticket)
            if status in (200, 404):
                results[service] = (status, fields)
            else:
                failed(service, attempt)
        return results

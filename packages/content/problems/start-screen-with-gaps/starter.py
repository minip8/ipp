from typing import Protocol


class Net(Protocol):  # given: the tests pass an object with these methods
    def now(self) -> int: ...
    def send(self, service: str, key: str) -> int: ...
    def receive(self, until: int) -> tuple[int, int, dict[str, str]] | None:
        """The next reply as (ticket, status, fields), or None."""


class Solution:
    def startScreen(self, login: str, net: Net) -> dict[str, str]:
        return {}

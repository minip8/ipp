from typing import NamedTuple, Protocol


# Given: the tests use these types, so leave them as they are.
class Delivery(NamedTuple):
    time: int
    id: int
    items: list[tuple[str, int]]


class Reply(NamedTuple):
    status: int
    retryAfter: int
    deliveries: list[Delivery]
    last: bool


class Source(Protocol):
    def now(self) -> int: ...
    def sleep(self, ms: int) -> None: ...
    def get(self, page: int) -> Reply: ...


class Solution:
    def fetchRows(self, perSecond: int, source: Source) -> list[str]:
        return []

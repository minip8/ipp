from collections import deque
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
    TRIES = 5
    FIRST_WAIT = 200

    def fetchRows(self, perSecond: int, source: Source) -> list[str]:
        sent = deque(maxlen=perSecond)  # times of the latest requests
        deliveries = {}  # by id, because one can be on two pages
        page, last = 1, False
        while not last:
            reply = self._get(page, perSecond, sent, source)
            if reply is None:
                return [f"failed on page {page}"]
            for d in reply.deliveries:
                deliveries[d.id] = d
            page, last = page + 1, reply.last
        return [f"{d.time},{d.id},{plant},{count}"
                for d in sorted(deliveries.values(), key=lambda d: (d.time, d.id))
                for plant, count in d.items]

    def _get(self, page: int, per_second: int, sent: deque, source: Source) -> Reply | None:
        """The page, or None if it has to be given up."""
        for attempt in range(self.TRIES):
            if len(sent) == per_second:
                source.sleep(max(0, sent[0] + 1000 - source.now()))
            sent.append(source.now())
            reply = source.get(page)
            if reply.status == 200:
                return reply
            if reply.status != 429 and not 500 <= reply.status <= 599:
                return None
            if attempt + 1 < self.TRIES:
                source.sleep(max(self.FIRST_WAIT * 2**attempt, reply.retryAfter))
        return None

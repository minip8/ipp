from typing import Callable


class Reader:
    def __init__(self, fetch: Callable[[], str], size: int):
        self.fetch = fetch
        self.size = size
        self.chunk = ""
        self.at = 0  # the first unread character of chunk
        self.finished = False

    def read(self, n: int) -> str:
        pieces = []
        while n > 0:
            if self.at == len(self.chunk):
                if self.finished:
                    break
                self.chunk = self.fetch()
                self.at = 0
                self.finished = len(self.chunk) < self.size
            piece = self.chunk[self.at:self.at + n]
            pieces.append(piece)
            self.at += len(piece)
            n -= len(piece)
        return "".join(pieces)

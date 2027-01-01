from collections import deque


class TokenStore:
    def __init__(self, pages: int, pageSize: int, width: int):
        self.page_size, self.width = pageSize, width
        self.keys = [0] * (pages * pageSize * width)
        self.values = [0] * (pages * pageSize * width)
        self.free = deque(range(pages))
        self.chats = {}  # chat -> [length, physical page of each logical page]

    def append(self, chat: int, key: list[int], value: list[int]) -> bool:
        length, table = self.chats.get(chat, (0, []))
        offset = length % self.page_size
        if offset == 0:
            if not self.free:
                return False
            table.append(self.free.popleft())
        at = (table[-1] * self.page_size + offset) * self.width
        self.keys[at:at + self.width] = key
        self.values[at:at + self.width] = value
        self.chats[chat] = (length + 1, table)
        return True

    def spans(self, chat: int, begin: int, end: int) -> list[list[int]]:
        out = []
        while begin < end:
            offset = begin % self.page_size
            count = min(self.page_size - offset, end - begin)
            out.append([self.chats[chat][1][begin // self.page_size], offset, count])
            begin += count
        return out

    def read(self, chat: int, begin: int, end: int) -> list[list[int]]:
        keys, values = [], []
        for page, offset, count in self.spans(chat, begin, end):
            at = (page * self.page_size + offset) * self.width
            keys += self.keys[at:at + count * self.width]
            values += self.values[at:at + count * self.width]
        return [keys, values]

    def release(self, chat: int) -> int:
        _, table = self.chats.pop(chat, (0, []))
        self.free.extend(table)
        return len(table)

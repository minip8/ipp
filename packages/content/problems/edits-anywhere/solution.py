from math import isqrt


class LongList:
    def __init__(self, n: int):
        self.build(list(range(n)))

    def build(self, items):
        self.count = self.built_for = len(items)
        self.target = t = max(16, isqrt(len(items)))
        # No block is empty, and two neighbours hold more than `target` together.
        self.blocks = [items[i:i + t] for i in range(0, len(items), t)]

    def rebuild_if_far_off(self):
        if self.count > 4 * self.built_for + 256 or 4 * self.count + 256 < self.built_for:
            self.build([x for b in self.blocks for x in b])

    def find(self, index):
        for i, block in enumerate(self.blocks):
            if index < len(block):
                return i, index
            index -= len(block)

    def join(self, i):
        blocks = self.blocks
        if not 0 <= i < len(blocks) - 1 or len(blocks[i]) + len(blocks[i + 1]) > self.target:
            return False
        blocks[i] += blocks.pop(i + 1)
        return True

    def get(self, index: int) -> int:
        i, at = self.find(index)
        return self.blocks[i][at]

    def insert(self, index: int, value: int) -> None:
        if not self.blocks:
            self.blocks.append([])
        if index == self.count:
            i, at = len(self.blocks) - 1, len(self.blocks[-1])
        else:
            i, at = self.find(index)
        block = self.blocks[i]
        block.insert(at, value)
        self.count += 1
        if len(block) > 2 * self.target:
            half = len(block) // 2
            self.blocks[i:i + 1] = [block[:half], block[half:]]
        self.rebuild_if_far_off()

    def erase(self, index: int) -> int:
        i, at = self.find(index)
        value = self.blocks[i].pop(at)
        self.count -= 1
        if not self.blocks[i]:
            self.blocks.pop(i)
        elif not self.join(i):
            self.join(i - 1)
        self.rebuild_if_far_off()
        return value

    def size(self) -> int:
        return self.count

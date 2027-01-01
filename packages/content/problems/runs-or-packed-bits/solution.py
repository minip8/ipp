class ColumnCodec:
    LONG_RUN = 8
    BLOCK = 64

    def __init__(self):
        self.value = 0  # the current run
        self.count = 0
        self.pending = []  # the current packed block

    def _close_block(self, out: list[str]) -> None:
        if not self.pending:
            return
        width = max(1, max(self.pending).bit_length())
        out.append(f"{len(self.pending) << 32 | width:016x}")
        word = filled = 0
        for v in self.pending:
            word |= v << filled
            filled += width
            if filled >= 64:
                out.append(f"{word & (1 << 64) - 1:016x}")
                word >>= 64
                filled -= 64
        if filled:
            out.append(f"{word:016x}")
        self.pending = []

    def _end_run(self, out: list[str]) -> None:
        if self.count >= self.LONG_RUN:
            self._close_block(out)
            out.append(f"{1 << 63 | self.count << 32 | self.value:016x}")
        else:
            for _ in range(self.count):
                self.pending.append(self.value)
                if len(self.pending) == self.BLOCK:
                    self._close_block(out)
        self.count = 0

    def push(self, values: list[int]) -> list[str]:
        out = []
        for v in values:
            if self.count and v != self.value:
                self._end_run(out)
            self.value = v
            self.count += 1
        return out

    def finish(self) -> list[str]:
        out = []
        self._end_run(out)
        self._close_block(out)
        return out

    def decode(self, words: list[str]) -> list[int]:
        out = []
        at = 0
        while at < len(words):
            head = int(words[at], 16)
            at += 1
            n, low = head >> 32 & 0x7FFFFFFF, head & 0xFFFFFFFF
            if head >> 63:
                out += [low] * n
                continue
            mask = (1 << low) - 1
            bits = have = 0
            for _ in range(n):
                if have < low:
                    bits |= int(words[at], 16) << have
                    at += 1
                    have += 64
                out.append(bits & mask)
                bits >>= low
                have -= low
        return out

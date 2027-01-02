class BadRecords(Exception):
    pass


class Reader:
    """Takes fields one after another from data[pos:end]."""

    def __init__(self, data, pos, end):
        self.data = data
        self.pos = pos
        self.end = end

    def byte(self):
        if self.pos >= self.end:
            raise BadRecords
        self.pos += 1
        return self.data[self.pos - 1]

    def unsigned(self, size):
        value = 0
        for _ in range(size):
            value = value * 256 + self.byte()
        return value

    def unsigned_little(self, size):
        value = 0
        for i in range(size):
            value += self.byte() << (8 * i)
        return value

    def signed(self, size):
        value = self.unsigned(size)
        if value >= 1 << (8 * size - 1):
            value -= 1 << (8 * size)
        return value

    def varint(self):
        value = 0
        shift = 0
        while True:
            b = self.byte()
            value |= (b & 0x7F) << shift
            shift += 7
            if b < 0x80:
                return value

    def text(self):
        size = self.byte()
        return "".join(chr(self.byte()) for _ in range(size))

    def align(self, size):
        while self.pos % size != 0:
            self.byte()


class CollarFile:
    HEADER_SIZE = 8
    CHECKSUM_SIZE = 2
    WITH_TEMPERATURE = 0x01

    def __init__(self, data):
        self.data = data

    def header_ok(self):
        if len(self.data) < self.HEADER_SIZE + self.CHECKSUM_SIZE:
            return False
        return self.data[0] == 0x44 and self.data[1] == 0x47 and self.data[2] == 1

    def checksum_ok(self):
        end = len(self.data) - self.CHECKSUM_SIZE
        total = 0
        for b in self.data[:end]:
            total = (total + b) % 0x10000
        return total == self.data[end] * 256 + self.data[end + 1]

    def lines(self):
        flags = self.data[3]
        r = Reader(self.data, 4, len(self.data) - self.CHECKSUM_SIZE)
        collar = r.unsigned(2)
        count = r.unsigned(2)
        name = r.text()
        r.align(4)
        time = r.unsigned(4)
        out = [f"collar {collar} {name}"]
        for _ in range(count):
            kind = r.byte()
            if kind != 1 and kind != 2:
                raise BadRecords
            time += r.varint()
            if kind == 2:
                out.append(f"{time} rest")
                continue
            speed = r.unsigned_little(2)
            east = r.signed(2)
            north = r.signed(2)
            line = f"{time} speed {speed} moved {east} {north}"
            if flags & self.WITH_TEMPERATURE:
                line += f" temperature {r.signed(1)}"
            out.append(line)
        if r.pos != r.end:
            raise BadRecords
        return out


class Solution:
    def decode(self, data: list[int]) -> list[str]:
        file = CollarFile(data)
        if not file.header_ok():
            return ["bad header"]
        if not file.checksum_ok():
            return ["bad checksum"]
        try:
            return file.lines()
        except BadRecords:
            return ["bad records"]

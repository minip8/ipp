class RawFrame:
    def __init__(self, rows: int, cols: int, align: int):
        self.rows = rows
        self.cols = cols
        used = (cols * 12 + 7) // 8
        self.stride = (used + align - 1) // align * align

    def unpack(self, buffer: list[int]) -> list[list[int]]:
        samples = []
        for r in range(self.rows):
            at = r * self.stride
            row = []
            for _ in range(self.cols // 2):
                row.append(buffer[at] | (buffer[at + 1] & 15) << 8)
                row.append(buffer[at + 1] >> 4 | buffer[at + 2] << 4)
                at += 3
            if self.cols % 2:
                row.append(buffer[at] | (buffer[at + 1] & 15) << 8)
            samples.append(row)
        return samples

    def pack(self, samples: list[list[int]]) -> list[int]:
        out = [0] * (self.rows * self.stride)
        for r, row in enumerate(samples):
            at = r * self.stride
            for c in range(0, self.cols - 1, 2):
                a, b = row[c], row[c + 1]
                out[at] = a & 255
                out[at + 1] = a >> 8 | (b & 15) << 4
                out[at + 2] = b >> 4
                at += 3
            if self.cols % 2:
                out[at] = row[-1] & 255
                out[at + 1] = row[-1] >> 8
        return out

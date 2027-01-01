class Quantizer:
    def __init__(self, observed: list[list[int]]):
        # The scale is span / unit, kept as a fraction.
        self.channels = []  # (span, unit, zero point)
        for samples in observed:
            lo = min(0, min(samples, default=0))
            hi = max(0, max(samples, default=0))
            if lo == hi:
                self.channels.append((1, 1, 0))
            else:
                self.channels.append((hi - lo, 255, self._round(-255 * lo, hi - lo) - 128))

    @staticmethod
    def _round(a: int, b: int) -> int:
        """a / b to the nearest whole number, halves to the even one; b > 0."""
        q, r = divmod(a, b)
        return q + (2 * r > b or (2 * r == b and q % 2 == 1))

    def zeroPoints(self) -> list[int]:
        return [zero for _, _, zero in self.channels]

    def quantize(self, channel: int, values: list[int]) -> list[int]:
        span, unit, zero = self.channels[channel]
        return [max(-128, min(127, self._round(v * unit, span) + zero)) for v in values]

    def dequantize(self, channel: int, codes: list[int]) -> list[int]:
        span, unit, zero = self.channels[channel]
        return [self._round((q - zero) * span, unit) for q in codes]

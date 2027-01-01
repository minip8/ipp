class Pages:
    def __init__(self, pageSize: int):
        self.offset_mask = pageSize - 1
        self.shift = self.offset_mask.bit_length()

    def samePage(self, a: int, b: int) -> bool:
        return (a ^ b) & ~self.offset_mask == 0

    def pagesTouched(self, address: int, bytes: int) -> int:
        return ((address + bytes - 1) >> self.shift) - (address >> self.shift) + 1

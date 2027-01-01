class Solution:
    def multiply(self, a: int, b: int) -> list[int]:
        a_high, a_low = a >> 16, a & 0xFFFF
        b_high, b_low = b >> 16, b & 0xFFFF
        ll, lh = a_low * b_low, a_low * b_high
        hl, hh = a_high * b_low, a_high * b_high
        middle = (ll >> 16) + (lh & 0xFFFF) + (hl & 0xFFFF)  # below 2^18
        low = (middle & 0xFFFF) << 16 | (ll & 0xFFFF)
        high = hh + (lh >> 16) + (hl >> 16) + (middle >> 16)
        return [high, low]

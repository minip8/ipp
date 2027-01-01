HEADER = 8


class Solution:
    def readMessage(self, bytes: list[int]) -> list[int]:
        if len(bytes) < HEADER or len(bytes) <= HEADER + bytes[7]:
            return [0] * 5
        end = HEADER + bytes[7]  # where the check byte is
        time = 0
        for b in bytes[3:7]:
            time = time << 8 | b
        check = 0
        for b in bytes[:end]:
            check ^= b
        return [int(check == bytes[end]), bytes[0] << 8 | bytes[1], bytes[2] >> 4, bytes[2] & 15, time, *bytes[HEADER:end]]

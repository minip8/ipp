class Solution:
    def meetingPoint(self, left: list[int], right: list[int], mouth: int, a: int, b: int) -> int:
        def find(station: int) -> int:
            """The meeting point if it is in this part of the river, else the boat that is, else -1."""
            if station in (-1, a, b):
                return station
            x = find(left[station])
            y = find(right[station])
            if x != -1 and y != -1:
                return station
            return y if x == -1 else x

        return find(mouth)

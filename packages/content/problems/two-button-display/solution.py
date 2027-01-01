class Solution:
    def canShow(self, a: int, b: int, x: int, y: int) -> bool:
        while x > a and y > b:
            if x > y:
                x %= y
            else:
                y %= x
        if x == a and y >= b:
            return (y - b) % a == 0
        if y == b and x >= a:
            return (x - a) % b == 0
        return False

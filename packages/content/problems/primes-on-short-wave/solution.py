class Solution:
    def countMessages(self, digits: str) -> int:
        limit, mod = 10**6, 10**9 + 7
        prime = bytearray([1]) * limit
        prime[0] = prime[1] = 0
        for p in range(2, 1000):
            if prime[p]:
                prime[p * p :: p] = bytes(len(range(p * p, limit, p)))

        n = len(digits)
        ways = [0] * (n + 1)  # ways[i]: messages that give the first i digits
        ways[0] = 1
        for i in range(n):
            ways[i] %= mod
            if ways[i] == 0 or digits[i] == "0":
                continue
            value = 0
            for j in range(i, min(i + 6, n)):
                value = value * 10 + int(digits[j])
                if prime[value]:
                    ways[j + 1] += ways[i]
        return ways[n] % mod

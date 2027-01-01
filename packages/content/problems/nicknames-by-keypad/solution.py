class NicknameFinder:
    KEYS = str.maketrans("abcdefghijklmnopqrstuvwxyz", "22233344455566677778889999")

    def __init__(self, nicknames: list[str]):
        self.by_digits = {}
        for name in nicknames:
            self.by_digits.setdefault(name.translate(self.KEYS), []).append(name)

    def find(self, digits: str) -> list[str]:
        return self.by_digits.get(digits, [])

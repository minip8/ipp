import re


class Solution:
    def unpack(self, text: str) -> list[list[str]]:
        bags = []
        open_bags = []
        for token in re.findall(r"[A-Za-z0-9]+|[(),]", text):
            if token == "(":
                if open_bags:
                    open_bags[-1].append("#" + str(len(bags)))
                elif bags:
                    return []  # a second outermost bag
                bags.append([])
                open_bags.append(bags[-1])
            elif not open_bags:
                return []
            elif token == ")":
                open_bags.pop()
            elif token != ",":
                open_bags[-1].append(token)
        return [] if open_bags else bags

class Solution:
    def readPost(self, numbers: list[int], signs: str) -> list[str]:
        cards = {}
        far = {}  # first card of a run of letters -> last card, and the other way round
        newest = 0  # last letter of the last message called out
        answer = []
        for number, sign in zip(numbers, signs):
            text = ""
            if number not in cards:
                cards[number] = sign
                left = cards.get(number - 1, "-") != "-"
                right = cards.get(number + 1, "-") != "-"
                if sign == "-":
                    runs = []
                    if right:
                        runs.append((number + 1, far[number + 1]))
                    if left:
                        runs.append((far[number - 1], number - 1))
                else:
                    first = far[number - 1] if left else number
                    last = far[number + 1] if right else number
                    far[first] = last
                    far[last] = first
                    runs = [(first, last)]
                for first, last in runs:
                    if first < last and last > newest and cards.get(first - 1) == "-" and cards.get(last + 1) == "-":
                        text = "".join([cards[n] for n in range(first, last + 1)])
                        newest = last
                        break
            answer.append(text)
        return answer

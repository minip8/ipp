class Stop(Exception):
    """A calculation ends with this error."""


class Solution:
    def runLines(self, lines: list[str]) -> list[str]:
        meaning = {}
        out = []
        for line in lines:
            tokens = line.split(" ")
            if len(tokens) > 1 and tokens[1] == "=":
                meaning[tokens[0]] = tokens[2:]
                continue
            stack = []
            try:
                self.carry_out(tokens, stack, meaning, set())
                if len(stack) == 1:
                    out.append(str(stack[0]))
                else:
                    out.append("left over" if stack else "empty")
            except Stop as error:
                out.append(str(error))
        return out

    def carry_out(self, tokens, stack, meaning, active):
        """active: the names whose meaning is being carried out now."""
        for token in tokens:
            if token in ("+", "-", "*", "swap"):
                if len(stack) < 2:
                    raise Stop("empty")
                right = stack.pop()
                left = stack.pop()
                if token == "+":
                    stack.append(left + right)
                elif token == "-":
                    stack.append(left - right)
                elif token == "*":
                    stack.append(left * right)
                else:
                    stack += [right, left]
            elif token in ("dup", "drop"):
                if not stack:
                    raise Stop("empty")
                if token == "dup":
                    stack.append(stack[-1])
                else:
                    stack.pop()
            elif token.isalpha():
                if token not in meaning:
                    raise Stop("unknown")
                if token in active:
                    raise Stop("loop")
                active.add(token)
                self.carry_out(meaning[token], stack, meaning, active)
                active.remove(token)
            else:
                stack.append(int(token))

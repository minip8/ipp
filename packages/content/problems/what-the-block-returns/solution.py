import re


class TypeProblem(Exception):
    pass


class Solution:
    """A plain type or placeholder is a str, a tuple is a list of types."""

    def returnType(self, inputs: list[str], output: str, given: list[str]) -> str:
        try:
            if len(inputs) != len(given):
                raise TypeProblem("error: count")
            bound = {}
            for want, got in zip(inputs, given):
                self.match(self.parse(want), self.parse(got), bound)
            # Before building the text: it can be far longer than any answer if a later placeholder is unbound.
            if any(name not in bound for name in re.findall(r"[A-Z]\d*", output)):
                raise TypeProblem("error: unbound")
            return self.show(self.parse(output), bound)
        except TypeProblem as problem:
            return str(problem)

    def parse(self, text):
        open_tuples = [[]]
        for token in re.findall(r"\w+|[()]", text):
            if token == "(":
                open_tuples.append([])
            elif token == ")":
                done = open_tuples.pop()
                open_tuples[-1].append(done)
            else:
                open_tuples[-1].append(token)
        return open_tuples[0][0]

    def match(self, want, got, bound):
        if isinstance(want, list):
            if not isinstance(got, list) or len(want) != len(got):
                raise TypeProblem("error: mismatch")
            for w, g in zip(want, got):
                self.match(w, g, bound)
        elif want[0].isupper():
            if bound.setdefault(want, got) != got:
                raise TypeProblem("error: conflict")
        elif want != got:
            raise TypeProblem("error: mismatch")

    def show(self, type, bound):
        if isinstance(type, list):
            return "(" + ",".join(self.show(part, bound) for part in type) + ")"
        return type if type[0].islower() else self.show(bound[type], bound)

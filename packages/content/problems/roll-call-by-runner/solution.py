from typing import Callable


class Camp:
    PATIENCE = 1001  # a question and its answer need at most 2 * 50 * 10 minutes

    def __init__(self, me: int, parent: int, children: list[int],
                 send: Callable[[int, str], None],
                 remind: Callable[[int], None],
                 report: Callable[[str, str], None]):
        self.me, self.parent, self.children = me, parent, children
        self.send, self.remind, self.report = send, remind, report
        self.heard = {}   # question -> {child: its answer}
        self.answer = {}  # question -> the finished answer of this camp

    def ask(self, question: str) -> None:
        if question in self.answer:
            self._pass_up(question)
        elif question not in self.heard:
            self.heard[question] = {}
            for c in self.children:
                self.send(c, "ask " + question)
            if self.children:
                self.remind(self.PATIENCE)
            self._finish(question)

    def receive(self, sender: int, text: str) -> None:
        kind, question, *rest = text.split(" ")
        if kind == "ask":
            self.ask(question)
        elif question not in self.answer:
            self.heard[question][sender] = rest[0]
            self._finish(question)

    def wake(self) -> None:
        open_questions = [q for q in self.heard if q not in self.answer]
        for q in open_questions:
            for c in self.children:
                if c not in self.heard[q]:
                    self.send(c, "ask " + q)
        if open_questions:
            self.remind(self.PATIENCE)

    def _finish(self, question: str) -> None:
        heard = self.heard[question]
        if len(heard) < len(self.children):
            return
        parts = [heard[c] for c in self.children]
        if question == "count":
            self.answer[question] = str(1 + sum(map(int, parts)))
        else:
            self.answer[question] = str(self.me) + (f"({','.join(parts)})" if parts else "")
        self._pass_up(question)

    def _pass_up(self, question: str) -> None:
        if self.parent == -1:
            self.report(question, self.answer[question])
        else:
            self.send(self.parent, f"tell {question} {self.answer[question]}")

class Solution:
    def readJson(self, text: str) -> list[list[str]]:
        self.text = text
        self.at = 0
        self.steps = []
        self.found = []
        try:
            self._value()
            if self.at < len(text):
                raise ValueError
        except ValueError:  # the cursor is at the offending character
            return [["error", str(self.at)]]
        return self.found

    def _peek(self):
        return self.text[self.at] if self.at < len(self.text) else ""

    def _expect(self, expected):
        for c in expected:
            if self._peek() != c:
                raise ValueError
            self.at += 1

    def _space(self):
        while self.at < len(self.text) and self.text[self.at] in " \t\n\r":
            self.at += 1

    def _value(self):
        """Reads one value and the whitespace on both sides of it."""
        self._space()
        c = self._peek()
        if c == "{" or c == "[":
            self._container(c)
        elif c == '"':
            self._emit("string", self._string())
        elif c == "t" or c == "f":
            word = "true" if c == "t" else "false"
            self._expect(word)
            self._emit("bool", word)
        elif c == "n":
            self._expect("null")
            self._emit("null", "null")
        else:
            self._emit("number", self._number())
        self._space()

    def _emit(self, kind, value):
        self.found.append([kind, value, *self.steps])

    def _container(self, opening):
        is_object = opening == "{"
        closing = "}" if is_object else "]"
        self.at += 1
        self._space()
        if self._peek() == closing:
            self.at += 1
            self._emit("object" if is_object else "array", "")
            return
        index = 0
        while True:
            if is_object:
                self._space()
                self.steps.append(self._string())
                self._space()
                self._expect(":")
            else:
                self.steps.append(str(index))
            self._value()
            self.steps.pop()
            index += 1
            if self._peek() != ",":
                break
            self.at += 1
        self._expect(closing)

    def _string(self):
        self._expect('"')
        out = []
        while (c := self._peek()) != '"':
            if c < " ":  # also true for the end of the text
                raise ValueError
            self.at += 1
            if c == "\\":
                c = self._peek()
                if c == "" or c not in '"\\/nt':
                    raise ValueError
                self.at += 1
                c = {"n": "\n", "t": "\t"}.get(c, c)
            out.append(c)
        self.at += 1
        return "".join(out)

    def _digits(self):
        if not "0" <= self._peek() <= "9":
            raise ValueError
        while "0" <= self._peek() <= "9":
            self.at += 1

    def _number(self):
        start = self.at
        if self._peek() == "-":
            self.at += 1
        if self._peek() == "0":
            self.at += 1
        else:
            self._digits()
        if self._peek() == ".":
            self.at += 1
            self._digits()
        if self._peek() in ("e", "E"):
            self.at += 1
            if self._peek() in ("+", "-"):
                self.at += 1
            self._digits()
        return self.text[start:self.at]

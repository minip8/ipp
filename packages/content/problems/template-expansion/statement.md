Implement a store of named values that can fill in templates.

- `set(name, value)` stores `value` under `name`, replacing any earlier value.
- `expand(text)` returns `text` with every reference `%name%` replaced by the stored value of `name`. Values can contain references themselves, and these are expanded too, using the values stored **at the time of the call**.

Text is read from left to right. At a `%`:

- if the very next character is also `%`, the two stand for one literal `%`;
- otherwise, if there is another `%` later in the text, everything between the two is a name;
- otherwise the `%` stands for itself.

Each value is read on its own by the same rules, and what it expands to is not read again. A reference to a name that was never set stays as it is, percent signs included. If expanding `text` runs into a value that refers to itself, directly or through others, `expand` returns `"<cycle>"` and nothing else.

**Example**

```
set("user", "Ada")
set("greeting", "Hello %user%")
expand("%greeting%, 100%% sure about %topic%?")
    -> "Hello Ada, 100% sure about %topic%?"
set("user", "%greeting%")
expand("%user%") -> "<cycle>"
```

**Constraints**

- At most `2000` calls; names are 1 to 10 letters `a`-`z`
- Each value and text has at most `1000` characters: letters, digits, spaces, `%` and `.,?!:-`
- No expansion is longer than `10^5` characters, and no chain of references is longer than `200`

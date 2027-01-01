A small device gets its settings as JSON and has no JSON library. Write the reader yourself, without `json` or any similar module. Return every plain value in `text` together with the way to reach it, in the order in which the values appear.

Each entry of the result is a list `[kind, value, step, step, ...]`:

| what is in the text | kind | value |
|---|---|---|
| a string | `string` | its characters, with escapes replaced |
| a number | `number` | exactly as written, such as `-0.50e3` |
| `true` or `false` | `bool` | `true` or `false` |
| `null` | `null` | `null` |
| `{}` with nothing in it | `object` | empty string |
| `[]` with nothing in it | `array` | empty string |

The steps lead from the outermost value to this one: a key for an object, a position from `0` for an array. Objects and arrays that are not empty get no entry of their own. If an object has the same key twice, both values are returned.

**The format**

- The text holds exactly one value, of any kind. Spaces, tabs, `\n` and `\r` may stand before and after every value, key and punctuation mark.
- An object is `{"key": value, ...}` and an array is `[value, ...]`. There is no comma after the last item.
- A string is in double quotes. Inside it, a backslash must be followed by `"`, `\`, `/`, `n` or `t`; `\n` and `\t` mean a newline and a tab. Other escapes do not exist here. A raw character with a code below 32 is not allowed in a string.
- A number is an optional `-`, then `0` or digits that do not start with `0`, then optionally `.` and at least one digit, then optionally `e` or `E`, an optional `+` or `-`, and at least one digit.

**Errors.** If the text is not valid, return only `[["error", p]]`, where `p` is the position, counted from 0, of the first character that cannot be right: no valid text begins with everything up to and including it. If the text merely ends too early, `p` is its length.

**Example**

```
{"port": 80, "tags": ["a\/b", {}], "on": true}

[["number", "80", "port"],
 ["string", "a/b", "tags", "0"],
 ["object", "", "tags", "1"],
 ["bool", "true", "on"]]
```

`[1, 02]` gives `[["error", "5"]]`: `[1, 0` could still become valid, but no number goes on after a leading `0` with another digit.

**Constraints**

- `0 <= text.length <= 10^5`, printable ASCII, tabs, `\n` and `\r`
- At most 100 objects and arrays are open at the same time.
- The result holds at most `10^6` characters.

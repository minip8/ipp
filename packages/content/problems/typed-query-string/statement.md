A search page keeps its filters in the address bar. Read them back: `text` holds zero or more parameters with an `&` between them, and each parameter has one of two forms.

- `key=value` adds the value to the key.
- `!key` adds the value `true` to the key.

A value is either a single item or a list `[item,item,...]`. A list adds each of its items to the key separately, from left to right. `[]` has no items: it adds nothing, but the key still counts as present. Lists are not nested.

An item has a type, and is written in the result as a letter, a colon and its text:

| item | result |
|---|---|
| `0`, or digits that do not start with `0` and may have a `-` in front (so not `-0`) | `i:` and the number as written |
| `true` or `false` | `b:true` or `b:false` |
| characters in double quotes | `s:` and the characters between the quotes |
| anything else, including nothing at all | `s:` and the item as written |

Inside quotes, `&`, `=`, `,`, `[` and `]` are ordinary characters. A backslash there stands for the character after it, which is always `"` or `\`.

Return one list per key: the key, then all its values in the order in which they were added. Keys are ordered by where they first appear.

**Example**

```
beds=2&!pool&area=["Old Town, North",7]&beds=any

[["beds", "i:2", "s:any"],
 ["pool", "b:true"],
 ["area", "s:Old Town, North", "i:7"]]
```

**Constraints**

- `0 <= text.length <= 10^5`. An empty text has no parameters.
- `text` always follows the rules above. Keys are made of letters, digits and `_`, are not empty, and are case-sensitive.
- Items without quotes contain no `&`, `,`, `[`, `]`, `"` or `\`. All characters are printable ASCII.

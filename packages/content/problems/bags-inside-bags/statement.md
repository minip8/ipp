A hiker writes down what is in the backpack. A bag is written as `(`, its contents and `)`, and a bag may hold other bags:

```
(tent, (pegs, mallet), rope)
```

- A **thing** is a run of letters and digits that is as long as possible.
- Commas and spaces separate things. Any number of them may stand anywhere inside a bag, so `(a,, b ,)` holds just `a` and `b`. No separator is needed next to a parenthesis: `(a(b)c)` holds `a`, a bag and `c`.
- `()` is an empty bag.

Number the bags `0, 1, 2, ...` in the order in which their `(` appears in `text`, so bag `0` is the backpack itself. Return a list in which entry `k` lists what lies directly in bag `k`, in the order of the text: a thing as it is written, and a bag as `#` followed by its number, such as `#1`.

The note is **valid** if it is exactly one bag, every parenthesis has its partner, and nothing but spaces stands before or after the bag. If it is not valid, return an empty list.

**Example**

```
text   = "(tent, (pegs, mallet), rope)"
answer = [["tent", "#1", "rope"], ["pegs", "mallet"]]
```

`(a) (b)`, `a, (b)`, `((a)` and the empty text are not valid.

**Constraints**

- `0 <= text.length <= 10^5`
- `text` consists of English letters, digits, commas, spaces, `(` and `)`.
- Bags may be nested as deep as the length allows.

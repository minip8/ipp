A mountain hut sends messages to the valley with a lamp: `0` is a short flash and `1` a long one. To save time, every message gets its own code book in which frequent characters have short codes.

The code book is a **tree**, built like this:

1. Every distinct character of the text starts as a tree of its own. Its weight is how often the character occurs.
2. While there is more than one tree, take out the lightest, then the lightest of the rest. Join them under a new node: the first one taken goes **left**, the second one **right**. The weight of the new tree is the sum of the two.
3. Whenever trees have **equal weight**, the one that contains the smallest character is taken first.

The code of a character is the path from the top of the tree down to it: `0` for each step left, `1` for each step right. If the text has only one distinct character, its code is `0`.

To send a tree, **write it as a string**. A single character is written as itself. A joined tree is written as `*`, then its left part, then its right part.

Implement:

- `encode(text)` returns `[bits, tree]`: the codes of all characters of `text` one after another, and the written tree. For an empty text, both are empty strings.
- `decode(bits, tree)` returns the text. The tree is written as above, but it may come from someone who chose its shape **in another way**. The bits are always a whole number of codes of that tree, and both strings are empty if the text was.

Characters are compared as in ASCII: digits, then capital letters, then small letters.

**Example**

```
encode("cocoa")               -> ["11011010", "*o*ac"]
decode("11011010", "*o*ac")   -> "cocoa"
```

The weights are `a` 1, `c` 2, `o` 2. First `a` is taken, then `c`, because it is smaller than `o`. They form a tree of weight 3. Now `o` is lighter, so it goes left. The codes are `o = 0`, `a = 10`, `c = 11`.

**Constraints**

- `text` has digits and English letters only, and at most `2 * 10^5` of them over all calls
- `bits` has at most `10^6` characters over all calls
- At most `1000` calls

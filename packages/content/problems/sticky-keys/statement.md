The keyboard of a library terminal is old and its keys stick: one press of a key puts the letter on the screen **one or more** times in a row. A press never goes missing and never produces a different letter.

Given `typed`, the text on the screen after a visitor entered one word, and `dictionary`, a list of words, return every word of the dictionary that the visitor may have been entering.

Return the words in the order in which they appear in `dictionary`. A word that the dictionary lists several times is returned **once**, at its first place. If no word is possible, return an empty array.

**Example**

```
typed      = "bboookk"
dictionary = ["book", "bok", "boook", "booook", "boo", "books"]
answer     = ["book", "bok", "boook"]
```

`"booook"` needs four presses of `o` and only three are on the screen. `"boo"` does not explain the `k`, and there is no `s` for `"books"`.

**Constraints**

- `1 <= typed.length <= 10^4`
- `1 <= dictionary.length <= 10^4`, each word has 1 to `10^4` letters, and all words together have at most `10^5` letters
- All strings are lowercase English letters.

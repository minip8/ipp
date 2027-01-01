In a word game, tiles are laid on a strip of squares numbered 1, 2, 3 and so on from the left. Each letter has a number of points, and the square **multiplies** them: a letter on square `i` earns `i` times its points. The **score** of a word is the sum over its letters, with the first letter on square 1.

Two words are **anagrams** when they use the same letters, each equally often. Every word is an anagram of itself.

Implement `AnagramBook`:

- `AnagramBook(words, points)` receives the words that the game accepts and the points of the 26 letters: `points[0]` for `a`, up to `points[25]` for `z`. Neither changes later.
- `best(letters)` returns the anagram of `letters` in `words` with the highest score. If several have that score, it returns the alphabetically smallest of them. If there is none, it returns an empty string.

`letters` need not be an accepted word itself. If it is one, it can be the answer. `best` is called **many times**.

**Example**

```
points: a = 1, e = 1, t = 3, all others 0
AnagramBook(["eat", "tea", "ate", "at"], points)
best("tea")  ->  "eat"
best("aet")  ->  "eat"
best("ta")   ->  "at"
best("tee")  ->  ""
```

`"eat"` scores 1·1 + 2·1 + 3·3 = 12, `"ate"` scores 1·1 + 2·3 + 3·1 = 10 and `"tea"` scores 1·3 + 2·1 + 3·1 = 8.

**Constraints**

- `1 <= words.length <= 10^4`, and the same word may be listed more than once
- `words[i]` and `letters` have 1 to 30 lowercase English letters
- `points.length == 26`, `0 <= points[i] <= 100`
- At most `10^4` calls to `best`

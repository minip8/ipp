A keyboard app suggests the next word while you type. It learns from a list of sentences: whenever word `b` comes directly after word `a` in the same sentence, that is one **sighting** of `b` after `a`.

The words seen after `a` are its **successors**. They are ranked by number of sightings, most first, and successors with equally many sightings are ranked alphabetically.

- `NextWords(sentences)` learns from all sentences. A sentence is one or more words separated by single spaces. The last word of a sentence is not followed by the first word of the next.
- `predict(word)` returns the best-ranked successor of `word`.
- `top(word, k)` returns the `k` best-ranked successors, best first, or all of them if there are fewer than `k`.
- `sample(word, r)` picks a successor at random, where a successor with twice the sightings is twice as likely. To make the result repeatable, the caller passes in the random number `r`. Write down every successor in ranked order, each repeated as often as it was sighted; the answer is the entry at index `r % total`, counted from 0, where `total` is the length of that list.

For a word without successors, `predict` and `sample` return an empty string and `top` an empty list. One word can have thousands of successors and be queried again and again, so queries should be fast.

**Example**

```
NextWords(["we eat rice", "we eat soup", "they eat rice and we sleep"])
predict("eat")     -> "rice"             seen twice, soup once
top("we", 5)       -> ["eat", "sleep"]
top("eat", 1)      -> ["rice"]
sample("eat", 1)   -> "rice"             the list is rice, rice, soup
sample("eat", 5)   -> "soup"             5 % 3 = 2
predict("soup")    -> ""
```

**Constraints**

- `1 <= sentences.length <= 10^4`, at most `10^5` words in total
- Words have 1 to 12 lowercase English letters
- `1 <= k <= 10`, `0 <= r <= 10^9`
- At most `10^5` queries; a queried word may be unknown

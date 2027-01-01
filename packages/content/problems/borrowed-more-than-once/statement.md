A library writes down the number of a book each time the book is borrowed. `loans` holds these numbers in the order of the loans.

Return a pair `[book, count]` for every book that was borrowed **more than once**, where `count` is how often it was borrowed. Put the pairs with the **highest count first**. Books with the same count are in the order of their **first** loan. If no book was borrowed twice, return an empty list.

Aim for **O(n)** time, without sorting by comparisons.

**Example**

```
loans  = [31, 8, 50, 8, 31, 12, 8, 77, 77]
answer = [[8, 3], [31, 2], [77, 2]]
```

Books 31 and 77 were both borrowed twice, and the first loan of 31 came earlier. Books 50 and 12 were borrowed only once.

**Constraints**

- `1 <= loans.length <= 10^5`
- `1 <= loans[i] <= 10^9`

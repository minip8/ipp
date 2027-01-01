Books stand on a long shelf, side by side and without gaps. The first book starts at the left end of the shelf, at 0 millimetres.

- `Shelf(names, widths)` sets up the shelf from left to right: book `names[i]` is `widths[i]` millimetres wide. All names are different.
- `leftEdge(name)` returns where the left edge of this book is, in millimetres from the left end of the shelf, or `-1` if there is no such book.
- `insert(name, width, index)` puts a new book on the shelf so that exactly `index` books stand to the left of it. The books from there on are pushed to the right. It returns `true`. If a book with this name is already on the shelf, nothing changes and it returns `false`.

Both methods must be fast on a long shelf.

**Example**

```
Shelf(["atlas", "novel", "poems"], [40, 25, 10])
leftEdge("poems")          -> 65       40 + 25
insert("diary", 15, 1)     -> true     atlas, diary, novel, poems
leftEdge("novel")          -> 55       40 + 15
leftEdge("atlas")          -> 0
insert("novel", 99, 0)     -> false    it is on the shelf already
leftEdge("poems")          -> 80       40 + 15 + 25
leftEdge("songs")          -> -1
```

**Constraints**

- `0 <= names.length == widths.length <= 3 * 10^4`
- Names have 1 to 10 lowercase letters or digits; every width is between `1` and `10^6`
- `0 <= index <=` the number of books on the shelf at that moment
- At most `3 * 10^4` calls

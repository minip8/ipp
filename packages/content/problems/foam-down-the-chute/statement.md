Pieces of foam fall one after another down a chute that is ten cells wide and closed at the bottom. Columns are numbered `0` to `9` from left to right. There are eight shapes, and a piece never turns:

```
B     R       P    T      S      Z      L     J

##    ####    #    ###    .##    ##.    #.    .#
##            #    .#.    ##.    .##    #.    .#
              #                         ##    ##
              #
```

(`#` is foam, `.` is empty.)

`drops` lists the pieces in the order in which they fall, separated by single spaces. Each is a letter for the shape and a digit for the column of the **leftmost** cells of the shape: `T4` fills columns 4, 5 and 6.

1. A piece falls straight down from above everything else, and stops as soon as any of its cells stands on the floor or on foam.
2. Then every **full** row, with foam in all ten cells, is cut out. All rows above it move down by exactly one row for each row cut out below them. They keep their form: nothing falls further into gaps.

Return the height of the foam after the last piece: the number of rows from the floor up to the highest row with any foam in it.

**Example**

```
drops  = "R0 R4 B8"
answer = 1
```

`R0` and `R4` lie on the floor in columns 0 to 7. `B8` fills columns 8 and 9 of the two lowest rows. The lowest row is full and is cut out, and the upper half of `B8` moves down to the floor.

**Constraints**

- `drops` has at most `10^4` pieces; it may be empty, and then the answer is `0`
- Every piece fits between columns `0` and `9`

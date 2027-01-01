A band is planning tonight's concert. Each member has written down some songs in the order they want to hear them: `wishes[i]` is the list of member `i`, first song first. A member may leave songs out, and then has no opinion about them.

Return one list with every song that appears in any member's list, each **exactly once**, so that every member's songs come in that member's order. Other songs may be played in between.

- If several lists are possible, return the **alphabetically first**: compare two lists at the first position where they differ, and take the one with the alphabetically smaller song there.
- If no list suits everybody, return an empty list.

**Example**

```
wishes = [["ember", "lanterns", "quiet"], ["lanterns", "arcade"], ["ember", "arcade", "quiet"]]
answer = ["ember", "lanterns", "arcade", "quiet"]
```

`arcade` is the alphabetically smallest title, but the second member wants `lanterns` before it, and the first member wants `ember` before `lanterns`.

**Constraints**

- `1 <= wishes.length <= 100`, `1 <= wishes[i].length <= 50`
- Titles have 1 to 12 lowercase letters. Titles are compared as in a dictionary, so `sun` comes before `sunday`.
- The titles in one member's list are all different.

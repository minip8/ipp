A robot arm records its moves as a string of the letters `U` (up), `D` (down), `L` (left) and `R` (right). `U` and `D` are opposites, and so are `L` and `R`.

Two moves that stand **directly next to each other** and are opposites, in either order, undo each other, so both are deleted from the string. The moves before and after them then become neighbours and may undo each other in turn. This goes on until no two neighbours are opposites.

Return the string that is left. It may be empty. It can be shown that the order in which pairs are deleted makes no difference to the result.

**Example**

```
moves  = "RUDLLUR"
answer = "LUR"
```

Deleting `UD` gives `RLLUR`. Now `RL` stands at the start, and deleting it gives `LUR`. No neighbours are opposites any more: the `L` and the `R` have a `U` between them.

**Constraints**

- `1 <= moves.length <= 10^5`
- `moves` contains only the letters `U`, `D`, `L` and `R`

Moles dig their burrows by a fixed plan. A system of **order** `k` is built like this:

- For `k = 0` and `k = 1` it is a single chamber.
- For `k >= 2` it is a top chamber with two tunnels going down. The **left** tunnel leads to the top chamber of a system of order `k - 1`, the **right** one to the top chamber of a system of order `k - 2`.

The chambers are numbered from `1`: first the top chamber, then all chambers of the left part, then all chambers of the right part. Inside each part the same rule is used again.

A mole sits in chamber `start` and wants to go to chamber `goal` of a system of order `order`. Return its shortest way as a string with one letter per move:

- `U`: up to the chamber above
- `L`: down the left tunnel
- `R`: down the right tunnel

If `start` and `goal` are the same chamber, return the empty string.

**Example**

A system of order 4:

```
        1
      /   \
     2     7
    / \   / \
   3   6 8   9
  / \
 4   5

order = 4, start = 4, goal = 9    ->    "UUURR"
order = 4, start = 5, goal = 6    ->    "UUR"
```

**Constraints**

- `0 <= order <= 70`
- `start` and `goal` are numbers of chambers in the system. A system of order 70 has about `6 * 10^14` chambers.

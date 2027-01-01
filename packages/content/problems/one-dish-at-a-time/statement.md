A canteen has a small screen that shows one dish at a time and works through the menu in a circle. The kitchen changes the menu while the screen is running. Implement `MenuScreen`, which starts with an empty menu:

- `add(dish)` puts a dish at the **end** of the menu. If the dish is already on the menu, nothing changes. A dish that was removed and is added again goes to the end like any other.
- `remove(dish)` takes a dish off the menu. If it is not on the menu, nothing changes.
- `next()` shows the next dish and returns its number. That is the first dish on the menu that was added **after** the dish shown last, or the first dish of the whole menu if there is none. The very first call shows the first dish of the menu. If the menu is empty, nothing is shown and `next()` returns `-1`.

The dish shown last still marks the place when it has been taken off the menu: the screen goes on with the dishes added after it, without skipping or repeating any. If it was added again in the meantime, the place is where it stood when it was shown.

**Example**

```
add(4), add(9), add(2)
next()     -> 4
next()     -> 9
remove(9)
next()     -> 2      the dish after 9
add(9)               the menu is now 4, 2, 9
next()     -> 9
next()     -> 4      back to the start
```

**Constraints**

- `1 <= dish <= 10^9`
- At most `10^5` calls in total

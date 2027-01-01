A program keeps its settings in a map from strings to strings. Before it stops, it writes the whole map into **one string**, and after the next start it builds the map again from that string.

Implement both directions:

- `save(settings)` returns a string that holds the whole map. You choose the format.
- `load(saved)` gets a string that `save` returned and gives back a map with exactly the same keys and values.

Keys and values can be empty and can contain **any** character: spaces, line breaks, quotes, digits, and every separator you may think of. Write the format yourself, without a ready-made one such as JSON or `pickle`.

Each test calls `save` on one object and `load` on a **new** one, as if the program had been started again. Everything `load` needs has to be in the string.

The samples show the map as a list of `[key, value]` entries. The result is the map that your `load` returned, as entries sorted by key.

**Example**

```
settings = { "name": "Ada", "note": "a=b, c=d", "": "x" }

load(save(settings))  ->  the same three entries
```

**Constraints**

- `0 <= entries <= 10^4`, and all keys are different.
- The keys and values have at most `10^6` characters in total.
- Characters are ASCII, with codes from `1` to `127`.

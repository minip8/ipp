A drawing is a set of named layers, and every layer has properties with whole-number values. Keep the drawing and its edit history.

- `Canvas()` starts with no layers.
- `apply(layer, property, value)` sets a property at once, creating the layer or the property if it is missing. The edit joins the **open batch**.
- `commit()` closes the open batch, so that later edits start a new one. It returns `false` and does nothing if the open batch has no edits.
- `undo()` reverts the latest batch that is not undone, as **one step**. If the open batch has edits, that is the one: it is closed and reverted. Returns `false` if there is nothing to undo.
- `redo()` applies the batch that was undone last again and returns `true`, or returns `false` if there is none. Any `apply` discards everything that could be redone.
- `describe(layer)` returns the layer's properties as `"property=value"`, sorted by property name, or an empty list if the layer does not exist.
- `layerCount()` returns the number of layers that exist.

Undo restores the drawing **exactly**: a property that did not exist before the batch is gone again, and so is a layer that had no properties. An edit counts as an edit even if it sets the value that was already there.

The drawing can be large, so no call may copy all of it. `undo` and `redo` should cost no more than the number of **different** properties in the batch, however often each was edited.

**Example**

```
apply("sky", "width", 10)
commit()             -> true
apply("sky", "width", 20)
apply("sky", "width", 30)
apply("sun", "size", 5)
layerCount()         -> 2
undo()               -> true     all three edits are one step
describe("sky")      -> ["width=10"]
layerCount()         -> 1        "sun" is gone
redo()               -> true
describe("sky")      -> ["width=30"]
```

**Constraints**

- Names have 1 to 10 lowercase letters; `0 <= value <= 10^9`
- At most `10^5` calls; `describe` is only called for layers with at most 50 properties

Write `Store`, a small key-value store that loses nothing when the power fails. It keeps its data in memory and writes what it needs to a disk, so that it can find it again.

- `Store(disk)` opens the store. The disk is empty at first, or it holds what an earlier `Store` left behind, perhaps in the middle of a call.
- `put(key, value)` sets the value of the key.
- `erase(key)` removes the key. If there is no such key, nothing happens.
- `get(key)` returns the value, or `""` if there is no such key.

When `put` or `erase` has **returned**, its change must survive every later power cut. If the power fails **during** the call, the key has either its old value or its new one afterwards, and all other keys are as they were.

**The disk**

The disk holds at most **10 files** at a time, with names of your choice. In C++ the contents are a `string`, in Python `bytes`.

| call | effect |
|---|---|
| `disk.read(name)` | returns the whole file, or nothing (`""`) if it does not exist |
| `disk.append(name, bytes)` | adds bytes to the end of the file, and creates it if necessary |
| `disk.sync(name)` | makes everything durable that is in this file now |
| `disk.rename(old, new)` | gives an existing file another name. A file `new` that existed is replaced |
| `disk.remove(name)` | deletes the file if it exists |

A power cut can come before, during or after any of these calls. Then:

- Every file keeps the bytes that were durable. Of the bytes added since, only a **first part** is left, of any length: none, some or all of them. What is left is undamaged, and durable from then on.
- `rename` and `remove` happen completely or not at all, and need no `sync`. But `rename` does not make the **contents** durable.

**Small and fast**

After each call, all files together may have at most `3 * L + 3000` bytes, where `L` is the sum of `key.length + value.length + 20` over the keys in the store. And a call may not write out the whole store each time: on average, the cost of a `put` may depend on its own key and value, but not on how much is in the store.

**How the tests call it**

You write only `Store`. `put`, `erase` and `get` go straight to it. When the power fails, a disk call throws an exception. Do not catch it: the tests do, and then open a new `Store`.

- `putMany(count, keys, size)` calls `put` `count` times, with the keys `"k0"`, `"k1"`, ... up to `keys` of them in turn, and values of `size` characters.
- `powerCut()`: the power fails between two calls. Everything that was not durable is lost, and a new `Store` is opened on the disk.
- `diskStaysSmall()`: whether the limits for the size and the number of files were kept after every call so far.
- `powerCutEverywhere()` repeats all calls of this test so far on an empty disk, again and again, and each time the power fails at another point: at every call that changes the disk, with different lengths of what is left, and sometimes again while the store is being opened. Each time it opens the store and compares all keys. Then it goes on writing, and cuts the power and compares again after each `put`. Returns at how many points something was wrong.

**Constraints**

- Keys have 1 to 50 characters and values 1 to 1,000. They are ASCII, and may contain any character but the one with code 0, such as a space or a newline.
- at most `30,000` calls of `put`, and at most 200 before `powerCutEverywhere`
- Only one thread uses the store.

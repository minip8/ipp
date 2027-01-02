Many threads write records into one file. Write the `LogWriter` they share, and the function that reads the file after a crash.

- `LogWriter(disk)` starts with an empty file. Nobody else writes to the disk.
- `push(record)` adds a record. It returns only when the record is **durable**, so that no crash can lose it. Any number of threads may call it at the same time.
- `recover(file)` gets the bytes of a file and returns its records in order. It is a static method and uses no disk.

A record is a string of any bytes (`bytes` in Python), and may be empty. You choose how the file looks, but it must keep the records apart, and every byte that a `push` adds must count: if one of them is missing or changed, its record is not whole any more. So do not add padding that nobody checks.

**The disk**

- `disk.append(bytes)` adds bytes to the end of the file. They are not durable yet. Only **one thread at a time** may be in `append`.
- `disk.sync()` is **slow**. When it returns, everything is durable that was appended **before the call began**. Only one thread at a time may be in `sync`. Another thread may append meanwhile, but this `sync` does not cover what it adds.

Pushes that come at the same time must share a `sync`: while 8 or more threads push without a break, there may be at most half as many syncs as pushes. But a lone push must not wait for company. A thread that waits must sleep and not use the processor.

**After a crash**

The file begins with everything that was durable. After that there can be a part of what was appended later. It may be cut off at any byte, and bytes in it may be wrong. Often they read as zero. `recover` returns the records up to the first one that is not whole and correct, and never one that was not pushed. A 32-bit checksum is good enough. In Python there is `zlib.crc32`, and the C++ starter contains a `checksum` function.

**How the tests call it**

You write only `LogWriter`. In the first four operations, one thread pushes records of the given `sizes`:

- `recoverWhole(sizes)`: the number of records that `recover` finds in the whole file.
- `recoverCut(sizes)`: the file is cut inside the last record, at each possible byte in turn. Returns the smallest and the largest number of records found.
- `recoverZeros(sizes)`: the same, but the bytes from there on are zeros. The file keeps its length.
- `recoverDamaged(sizes)`: the same, but only that one byte is changed.
- `pushAll(threads, each)`: every thread pushes `each` records. Returns the number of different records found in the file, of records found again, of records that come before an earlier one of the same thread, and of records that were not durable when `push` returned.
- `fewSyncs()`: whether the last `pushAll` used at most half as many syncs as pushes.
- `spinsWhileSyncing(threads)`: whether the processor is busy while all threads wait for a sync.

Where `recover` returns something other than the first records that were pushed, the number is `-1`. If your threads get stuck, the test ends with the time limit.

If you start a thread of your own, end it in the destructor (C++) or make it a daemon (Python).

**Constraints**

- at most 16 threads, and 1,000 pushes for each writer
- a record has at most 300 bytes

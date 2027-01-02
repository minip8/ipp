**What this is testing**
Group commit: what may be promised when `push` returns, and how many callers share one slow sync without losing that promise. Then a file format that survives a torn end.

**Approaches**
- Expected: callers put their framed record into a shared buffer under a lock and take a number. If nobody is writing, the caller becomes the leader: it takes the whole buffer, releases the lock, appends and syncs once, marks everything up to the last number it took as durable, and wakes all. The others sleep until their number is durable, or until the leader has finished and one of them must lead. The batch grows by itself: whatever arrives during one sync goes into the next.
- A writer thread of its own that loops over "take the buffer, append, sync, wake all". Just as good; it needs a clean end.
- Format: length, checksum, bytes. The checksum should cover the length too.

**Common wrong turns**
- A lock around append and sync: correct, but one sync per push.
- One lock for appending and one around the sync, with a check "am I durable already?" in between. It looks as if the waiting threads share the next sync. But a `mutex` is not fair: the thread that has just synced comes back with its next record and takes the lock again before a waiting one wakes up, so most syncs still serve one push.
- Marking as durable what was queued when the sync **ended**. Records that arrived during the sync were not covered. Remember the last number before you let go of the lock.
- Returning after `append`. Ask what the caller may tell its own client at this moment.
- Waking one waiter after a sync: a whole batch is waiting, so some sleep for ever.
- Separating records with a newline: a record may contain any byte.
- Length without checksum: a tail of zeros, or a file that got its new length but not its data, looks like a record.
- A checksum of the contents only. `crc32` of nothing is 0, so eight zero bytes are then a valid empty record.
- Waiting a fixed time to collect a batch: it makes a lone push slow and gains little.

**Hint ladder**
1. What exactly has to be true when `push` returns?
2. Ten threads arrive while a sync is running. Can that sync help them? How many more syncs do they need?
3. Who does the next sync, and how do the others learn that their record was in it?
4. The length at the front of the last record is right, but half of its bytes are missing or zero. How does the reader notice?

**Follow-ups**
- `sync` fails. Retrying is not safe: the system may have dropped the unwritten pages and report success the next time. Fail all waiting pushes and refuse new ones, or go on in a new file.
- The writer opens an existing file with a torn end. It must cut that off first, otherwise the new records stand behind a broken one and are never read.
- Backpressure: limit the buffer, and make `push` wait or refuse.
- An asynchronous `push` that calls back when the record is durable.
- File rotation: also the directory entry of a new file must be synced.
- How would you test it with real crashes?

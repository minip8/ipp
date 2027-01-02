**What this is testing**
Write-ahead logging: in which order things must reach the disk, and what may be on it at every moment in between. Let the candidate walk through a power cut after each line of their `put` and of their compaction.

**Approaches**
- Expected: one log file. `put` appends a record (kind, lengths, key, value), syncs, and then changes the map. `erase` appends a record of its own. Opening replays the log and stops at a record that is not whole.
- Compaction: when the log is more than about twice as large as the live data, write all live records to a second file, sync it, and rename it onto the log. The rename is the moment at which the new file counts. The limit grows with the live data, so each compaction is paid for by the writes since the last one.
- A snapshot file and a log file next to it also work. A power cut between "new snapshot in place" and "log removed" must then be harmless: replaying the whole old log over the newer snapshot gives the same result.
- One file for each key, replaced by writing a new file, syncing and renaming it. Right, and simpler, which is why the statement allows only 10 files. Ask what it costs on a real disk: a block and a directory entry for each key, and a sync of the directory for each `put`.

**Common wrong turns**
- Returning before the sync.
- Renaming the new file before it is synced: the good log is gone, and the new one may be empty after a power cut.
- Removing the old log and then renaming. There is a moment without any log.
- Leaving the torn end in the log and appending behind it. The next replay stops at the torn record, or reads the new one as its missing part. Everything written since is lost. Compacting right after opening repairs it.
- A half-written second file from an earlier power cut: appending to it mixes old and new. Remove it first.
- Forgetting that an erased key needs a record. It comes back after the next start.
- Separating fields with spaces or newlines, which keys and values may contain.
- Compacting when the log reaches a fixed size. Once the live data is larger than that, every `put` compacts.

**Hint ladder**
1. What must be on the disk when `put` returns? What is the cheapest way to get it there?
2. The power fails while your record is being written. What does the next start see, and how does it know?
3. And what happens to the record that is written after that?
4. The log holds a thousand old values of one key. How do you get rid of them, so that at every moment one complete file exists?

**Follow-ups**
- Bytes may also be damaged, not only missing: add a checksum to each record.
- Many threads: who holds which lock during a sync, and how can several puts share one (group commit)?
- Compaction while the store is being used: start a new log, write the old state in the background, then replace.
- On a real file system a new file and a rename are durable only after a sync of the directory.
- More data than memory: keep only the positions of the values in memory.

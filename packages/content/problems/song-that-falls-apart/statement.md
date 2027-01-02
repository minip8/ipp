The editor of a music program crashes, loses memory and sometimes plays the wrong notes. The code you are given is the part that owns the memory. Read it, find out what is wrong, and repair it.

This is how it **should** behave.

- A `Track` is a list of notes. `play()` returns them.
- An `EchoTrack` is a `Track` with a list of `drops`. `play()` returns the notes, and then for each drop, in order, all the notes again, each lowered by that drop.
- A `Song` is a list of tracks of both kinds. It has **its own copy** of each track, which stays what it was: an `EchoTrack` in a song still plays as an `EchoTrack`.
  - `add(track)` puts a copy of the track at the end.
  - `replace(i, track)` puts a copy of the track in place of track `i`. The given track may be one of this same song, also track `i` itself.
  - `remove(i)` takes out track `i`. The tracks behind it move one place forward.
  - `at(i)` returns track `i`, `size()` the number of tracks, and `length()` the number of notes that all tracks together play.
- Tracks and songs are **values**. They can be copied and assigned, also to themselves. After that, a change of one does not change the other.
- Every block of memory is freed exactly once, at the latest when its owner is destroyed.

Keep the names and the public functions; the tests use them. Everything else may change. Small repairs are enough.

**How the tests call it**

The tests keep songs, numbered from `0` in the order of `newSong` and `copySong`, and count blocks of memory:

| Operation | What it does |
|---|---|
| `newSong()` | makes an empty song and returns its number |
| `addTrack(song, notes)` | `add(Track(notes))` |
| `addEcho(song, notes, drops)` | `add(EchoTrack(notes, drops))` |
| `play(song, i)` | `at(i).play()` |
| `length(song)` | `length()` |
| `setNote(song, i, k, note)` | `at(i).setNote(k, note)` |
| `replace(song, i, from, j)` | `song.replace(i, from.at(j))` |
| `remove(song, i)` | `remove(i)` |
| `copySong(song)` | makes a copy with the copy constructor and returns its number |
| `assignSong(to, from)` | `to = from` |
| `assignEcho(notesA, dropsA, notesB, dropsB)` | makes two echo tracks, runs `a = b`, sets note 0 of `b` to 0, and returns what `a` and `b` play |
| `assignTrackToItself(notes)` | makes a track, runs `t = t`, and returns what it plays |
| `deleteSong(song)` | destroys the song |
| `blocksInUse()` | how many blocks your code has allocated and not freed |
| `badDeletes()` | how often your code freed something that was not an allocated block. Such a call has no effect, and freed memory is overwritten |

**Example**

```
newSong()                       ->  0
addEcho(0, [60, 64], [12, 24])
play(0, 0)                      ->  [60, 64, 48, 52, 36, 40]
length(0)                       ->  6
deleteSong(0)
blocksInUse()                   ->  0
badDeletes()                    ->  0
```

**Constraints**

- at most 1000 operations, 50 songs, 100 tracks in a song, 50 notes and 10 drops in a track
- a track has at least one note; the list of drops may be empty
- all positions are valid, and a deleted song is not used again

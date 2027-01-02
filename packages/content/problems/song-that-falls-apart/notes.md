**What this is testing**
Reading somebody else's C++ and knowing where ownership goes wrong: copying, destroying, and storing objects of a derived class. Let the candidate read for a few minutes and say what they see before they type.

**What is wrong in the code**
1. `Track::operator=` frees its notes before it copies. With `t = t` both are the same object: the old notes are gone, and the new, unwritten block is copied onto itself.
2. `~Track` is not virtual. `Song` deletes echo tracks through a `Track*`: undefined behaviour, in practice the drops are never freed.
3. `EchoTrack` has no copy constructor. The one from the compiler copies the pointer `drops_`, so two tracks free the same block.
4. `EchoTrack` has no assignment either. The old drops are lost, and the new ones are shared and freed twice.
5. `Song::add` and `Song::replace` make a `new Track(track)`. An echo track loses its echo (slicing). Needs a virtual `clone()`.
6. `Song` has an assignment but no copy constructor: both copies own the same tracks.
7. `Song::replace` deletes the old track before it copies the new one, which may be the same.
8. `Song::remove` does not delete the track.

Some faults hide others. While tracks are sliced in `add`, no echo track is ever deleted through a `Track*`, so the missing virtual destructor shows only after slicing is repaired.

**What is not wrong**
- `delete[]` of a null pointer (no drops, empty song).
- `std::copy` from a null `tracks_` with size 0 in `grow`.
- `Song::operator=` with its check for itself, followed by `clear()` and `add`. Only weak if an allocation throws half-way.
- `at` in two versions.

**Approaches**
- Small repairs, as in the reference: rule of three in all three classes, `virtual ~Track`, `virtual Track* clone() const`.
- Let members own the memory: `std::vector<int>` for notes and drops and `std::vector<std::unique_ptr<Track>>` in `Song`. Then only the destructor of `Track`, `clone` and the copying of `Song` are written by hand. Ask why `clone` is still needed.

**Hint ladder**
1. Which classes own memory, and which special functions does each have? What does the compiler write for the others?
2. What is the exact type of the object that `add` creates?
3. Which destructor runs in `delete tracks_[i]`?
4. Go through each function with the thought: and if both are the same object?

**Follow-ups**
- `Track& a = echo1; a = echo2;` compiles. What does it copy? How can one prevent it? (Only the base part; make assignment protected or delete it.)
- What is left behind if `new` throws in each assignment? Copy and swap.
- Add move operations. Why should they be `noexcept`?
- Which tools would have found these faults? (`-Wnon-virtual-dtor`, AddressSanitizer, LeakSanitizer.) Which of them would they miss? (Slicing.)

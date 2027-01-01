The script of a radio play marks who speaks with tags. `<owl>` starts the part of the voice `owl` and `</owl>` ends it. A part can stand inside another part: then the inner voice interrupts the outer one, which goes on after the closing tag.

Every stretch of text is spoken by **one** voice, the one whose part is the innermost around it. Text outside all parts is a stage direction and is not spoken.

One actor plays all voices whose name starts with the letter `initial`. Return what this actor reads:

- A **piece** is the text between one tag and the next (or an end of the script). Take the pieces spoken by the actor's voices, in the order in which they stand in the script.
- Remove the spaces at both ends of each piece. Spaces inside a piece stay as they are. Leave out pieces that are then empty.
- Join the pieces with one space. If there are none, return an empty string.

**Example**

```
script  = "Night. <sam>Who is <owl>Hoo</owl> there? </sam><sue> Only me </sue>"
initial = "s"
answer  = "Who is there? Only me"
```

`sam` speaks the pieces `"Who is "` and `" there? "`, and `sue` speaks `" Only me "`. `"Hoo"` stands inside the part of `sam`, but the owl says it. `"Night. "` is a stage direction.

**Constraints**

- `0 <= script.length <= 10^5`
- A name has 1 to 10 characters, lowercase letters and digits, and starts with a letter. A tag holds nothing but the name, with a `/` in front of it in a closing tag.
- Every part is closed, and parts never cross: a closing tag always belongs to the part opened last that is still open.
- Outside the tags there are only letters, digits, spaces and `. , ! ? ' -`
- `initial` is one lowercase letter

# Changelog

## 0.1.1

- Problems with real threads work. On Linux and WSL nearly all of them failed with "can't start new thread" or ended
  early, and in Python on Windows too.
- On macOS and Windows a solution with threads has more time, because waking a thread takes longer there.
- Five C++ problems about memory are not offered on Windows, and two of them not on macOS: their tests need Linux.

## 0.1.0

The first version: interview++ in a window beside Zed or another editor.

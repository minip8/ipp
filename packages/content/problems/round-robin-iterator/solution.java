import java.util.*;

class RoundRobinIterator {
    private final int[][] lists;
    private final ArrayDeque<int[]> cursors = new ArrayDeque<>();  // {list, position}

    public RoundRobinIterator(int[][] lists) {
        this.lists = lists;
        for (int i = 0; i < lists.length; i++)
            if (lists[i].length > 0) cursors.addLast(new int[] {i, 0});
    }

    public boolean hasNext() { return !cursors.isEmpty(); }

    public int peek() {
        int[] c = cursors.peekFirst();
        return lists[c[0]][c[1]];
    }

    public int next() {
        int[] c = cursors.pollFirst();
        int value = lists[c[0]][c[1]];
        if (c[1] + 1 < lists[c[0]].length) cursors.addLast(new int[] {c[0], c[1] + 1});
        return value;
    }
}

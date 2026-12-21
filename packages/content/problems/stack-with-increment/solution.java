import java.util.*;

class IncrementStack {
    private final long[] stack, inc;  // inc[i]: still owed to every element at index <= i
    private int size = 0;

    public IncrementStack(int maxSize) {
        stack = new long[maxSize];
        inc = new long[maxSize];
    }

    public void push(int x) {
        if (size < stack.length) {
            stack[size] = x;
            inc[size++] = 0;
        }
    }

    public long pop() {
        if (size == 0) return -1;
        size--;
        long owed = inc[size];
        if (size > 0) inc[size - 1] += owed;
        return stack[size] + owed;
    }

    public void increment(int k, int val) {
        int i = Math.min(k, size) - 1;
        if (i >= 0) inc[i] += val;
    }
}

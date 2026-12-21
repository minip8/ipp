import java.util.*;

class Solution {
    public int run(String program) {
        final long LIMIT = (1 << 20) - 1;
        long[] stack = new long[program.length() / 2 + 2];
        int size = 0;
        for (String word : program.split(" ")) {
            long value;
            if (word.equals("POP")) {
                if (size == 0) return -1;
                size--;
                continue;
            } else if (word.equals("DUP")) {
                if (size == 0) return -1;
                value = stack[size - 1];
            } else if (word.equals("+") || word.equals("-")) {
                if (size < 2) return -1;
                long a = stack[--size], b = stack[--size];
                value = word.equals("+") ? a + b : a - b;
            } else {
                value = Long.parseLong(word);
            }
            if (value < 0 || value > LIMIT) return -1;
            stack[size++] = value;
        }
        return size == 0 ? -1 : (int) stack[size - 1];
    }
}

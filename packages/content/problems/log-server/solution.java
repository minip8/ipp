import java.util.*;

class LogServer {
    private static final int WINDOW = 3600;
    private final int m;
    private final ArrayDeque<int[]> recent = new ArrayDeque<>();  // {timestamp, id} in the last hour

    public LogServer(int m) { this.m = m; }

    public void recordLog(int logId, int timestamp) {
        recent.addLast(new int[] {timestamp, logId});
        while (recent.peekFirst()[0] <= (long) timestamp - WINDOW) recent.pollFirst();
    }

    public List<Integer> getLogs() {
        int k = Math.min(m, recent.size()), skip = recent.size() - k;
        List<Integer> out = new ArrayList<>(k);
        for (int[] log : recent) {
            if (skip-- > 0) continue;
            out.add(log[1]);
        }
        return out;
    }

    public int getLogCount() { return recent.size(); }
}

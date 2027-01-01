// interview++ test harness for "twin-files". Appended after the candidate's code in judged runs.
// Builds the disk functions over the test's rows and returns the candidate's own answer; breaking
// the reading rules throws.
class TwinFilesCheck {
    private String broken = null;
    private int reads = 0;

    private IllegalStateException fail(String message) {
        if (broken == null) broken = message;
        return new IllegalStateException(broken);
    }

    public java.util.List<java.util.List<String>> findTwins(String[][] disk) {
        final int block = 1000, budget = 20000;
        final java.util.Map<String, java.util.List<String>> folders = new java.util.HashMap<>();
        final java.util.Map<String, String[]> files = new java.util.HashMap<>();
        folders.put("/", new java.util.ArrayList<>());
        for (String[] row : disk) {
            String path = row[0];
            int cut = path.lastIndexOf('/', path.length() - 2) + 1;
            folders.computeIfAbsent(path.substring(0, cut), k -> new java.util.ArrayList<>()).add(path.substring(cut));
            if (path.endsWith("/")) folders.computeIfAbsent(path, k -> new java.util.ArrayList<>());
            else if (!path.endsWith("@")) files.put(path, row);
        }
        java.util.function.Function<String, java.util.List<String>> listDir = folder -> {
            if (broken != null || !folders.containsKey(folder))
                throw fail("listDir(\"" + folder + "\"): there is no such directory");
            return new java.util.ArrayList<>(folders.get(folder));
        };
        java.util.function.ToLongFunction<String> sizeOf = path -> {
            if (broken != null || !files.containsKey(path))
                throw fail("sizeOf(\"" + path + "\"): there is no such file");
            return Long.parseLong(files.get(path)[2]);
        };
        java.util.function.BiFunction<String, Long, String> readAt = (path, offset) -> {
            String call = "readAt(\"" + path + "\", " + offset + "): ";
            if (broken != null || !files.containsKey(path)) throw fail(call + "there is no such file");
            String[] file = files.get(path);
            String text = file[1];
            long size = Long.parseLong(file[2]), changed = Long.parseLong(file[3]);
            if (size < 0) throw fail(call + "the file cannot be opened");
            if (offset < 0 || offset > size) throw fail(call + "the offset is outside 0.." + size);
            if (++reads > budget) throw fail("readAt() was called more than " + budget + " times");
            char[] piece = new char[(int) Math.min(block, size - offset)];
            int at = piece.length > 0 ? (int) (offset % text.length()) : 0;
            for (int i = 0; i < piece.length; i++) {
                piece[i] = text.charAt(at);
                if (++at == text.length()) at = 0;
            }
            if (offset <= changed && changed < offset + piece.length) piece[(int) (changed - offset)] = '#';
            return new String(piece);
        };
        java.util.List<java.util.List<String>> answer = new Solution().findTwins(listDir, sizeOf, readAt);
        if (broken != null) throw new IllegalStateException(broken);  // the candidate caught it
        return answer;
    }
}

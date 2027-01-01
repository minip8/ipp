// interview++ test harness for "twin-files". Appended after the candidate's code in judged runs.
// Builds the disk functions over the test's rows and returns the candidate's own answer; breaking
// the reading rules throws.
#include <algorithm>
#include <functional>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>

class TwinFilesCheck {
    struct File {
        std::string text;
        long long size, changed;
    };

public:
    std::vector<std::vector<std::string>> findTwins(std::vector<std::vector<std::string>>& disk) {
        const long long block = 1000;
        const int budget = 20000;
        std::unordered_map<std::string, std::vector<std::string>> folders;
        std::unordered_map<std::string, File> files;
        folders["/"];
        for (const auto& row : disk) {
            const std::string& path = row[0];
            const std::size_t cut = path.rfind('/', path.size() - 2) + 1;
            folders[path.substr(0, cut)].push_back(path.substr(cut));
            if (path.back() == '/') folders[path];
            else if (path.back() != '@') files[path] = File{row[1], std::stoll(row[2]), std::stoll(row[3])};
        }
        int reads = 0;
        std::string broken;
        auto fail = [&](const std::string& message) {
            if (broken.empty()) broken = message;
            throw std::runtime_error(broken);
        };
        std::function<std::vector<std::string>(const std::string&)> listDir = [&](const std::string& folder) {
            auto it = folders.find(folder);
            if (!broken.empty() || it == folders.end())
                fail("listDir(\"" + folder + "\"): there is no such directory");
            return it->second;
        };
        std::function<long long(const std::string&)> sizeOf = [&](const std::string& path) {
            auto it = files.find(path);
            if (!broken.empty() || it == files.end())
                fail("sizeOf(\"" + path + "\"): there is no such file");
            return it->second.size;
        };
        std::function<std::string(const std::string&, long long)> readAt = [&](const std::string& path,
                                                                                long long offset) {
            const std::string call = "readAt(\"" + path + "\", " + std::to_string(offset) + "): ";
            auto it = files.find(path);
            if (!broken.empty() || it == files.end()) fail(call + "there is no such file");
            const File& file = it->second;
            if (file.size < 0) fail(call + "the file cannot be opened");
            if (offset < 0 || offset > file.size)
                fail(call + "the offset is outside 0.." + std::to_string(file.size));
            if (++reads > budget)
                fail("readAt() was called more than " + std::to_string(budget) + " times");
            const long long length = std::min(block, file.size - offset);
            std::string piece(static_cast<std::size_t>(length), ' ');
            std::size_t at = length ? static_cast<std::size_t>(offset % static_cast<long long>(file.text.size())) : 0;
            for (char& c : piece) {
                c = file.text[at];
                if (++at == file.text.size()) at = 0;
            }
            if (offset <= file.changed && file.changed < offset + length)
                piece[static_cast<std::size_t>(file.changed - offset)] = '#';
            return piece;
        };
        auto answer = ::Solution().findTwins(listDir, sizeOf, readAt);
        if (!broken.empty()) throw std::runtime_error(broken);  // the candidate caught it
        return answer;
    }
};

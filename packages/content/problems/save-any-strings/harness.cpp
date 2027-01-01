// interview++ test harness for "save-any-strings". Appended after the candidate's code in judged runs.
// The format is the candidate's choice, so the test looks only at the map that comes back. Saving and
// loading use different objects, so that the string has to carry everything.
#include <map>
#include <string>
#include <vector>

class SaveAndLoad {
public:
    std::vector<std::vector<std::string>> saveAndLoad(std::vector<std::vector<std::string>>& entries) {
        std::map<std::string, std::string> settings;
        for (auto& e : entries) settings[e[0]] = e[1];
        std::string saved;
        {
            ::Settings writer;
            saved = writer.save(settings);
        }
        ::Settings reader;
        std::vector<std::vector<std::string>> out;
        for (auto& [key, value] : reader.load(saved)) out.push_back({key, value});
        return out;
    }
};

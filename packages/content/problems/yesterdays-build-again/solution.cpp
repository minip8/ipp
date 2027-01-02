#include <bits/stdc++.h>
using namespace std;

// A number that stands for the text.
long long digest(const string& text) {
    long long value = 7;
    for (char c : text) value = (value * 131 + c) % 1000000007;
    return value;
}

struct Target {
    string name;
    vector<string> sources;  // paths
    vector<string> deps;     // names of other targets
    vector<string> flags;
};

class BuildServer {
    string compiler;
    map<string, string> files;  // text by path
    map<string, Target> targets;
    map<long long, optional<long long>> cache;  // artifact by key
    // Artifacts of the targets that this build is done with; empty for a failed one.
    map<string, optional<long long>> artifacts;
    vector<string> log;

public:
    BuildServer(string compiler) : compiler(compiler) {}

    void setCompiler(string version) { compiler = version; }

    void setFile(string path, string text) { files[path] = text; }

    void setTarget(string name, vector<string>& sources, vector<string>& deps, vector<string>& flags) {
        targets[name] = {name, sources, deps, flags};
    }

    vector<string> build(string name) {
        log.clear();
        artifacts.clear();
        run(targets.at(name));
        optional<long long> artifact = artifacts.at(name);
        log.push_back(name + " = " + (artifact ? to_string(*artifact) : "nothing"));
        return log;
    }

private:
    void run(const Target& target) {
        if (artifacts.count(target.name)) return;
        for (const string& dep : target.deps) run(targets.at(dep));
        for (const string& dep : target.deps) {
            if (artifacts.at(dep)) continue;
            log.push_back("skip " + target.name);
            artifacts[target.name] = nullopt;
            return;
        }
        long long key = keyOf(target);
        if (cache.count(key)) {
            log.push_back("fetch " + target.name + ": hit");
            artifacts[target.name] = cache[key];
            return;
        }
        log.push_back("fetch " + target.name + ": miss");
        optional<long long> artifact;
        optional<string> code = compile(target);
        if (code) {
            artifact = package(target, *code);
            cache[key] = artifact;
        }
        artifacts[target.name] = artifact;
    }

    // Says which artifact in the cache belongs to the target as it is now.
    long long keyOf(const Target& target) {
        vector<string> parts = {target.name, compiler};
        for (const string& flag : target.flags) parts.push_back(flag);
        for (const string& path : target.sources) {
            parts.push_back(path);
            parts.push_back(files.at(path));
        }
        for (const string& dep : target.deps) parts.push_back(to_string(*artifacts.at(dep)));
        string all;
        for (const string& part : parts) all += part + "\n";
        return digest(all);
    }

    // Returns the code, or nothing if a file has an error.
    optional<string> compile(const Target& target) {
        string code = compiler + "\n";
        for (const string& flag : target.flags) code += flag + " ";
        for (const string& path : target.sources) {
            string text = files.at(path);
            text = text.substr(0, text.find('#'));  // a comment goes up to the end
            if (text.find("error") != string::npos) {
                log.push_back("compile " + target.name + ": error in " + path);
                return nullopt;
            }
            code += "\n" + path + "=" + text;
        }
        log.push_back("compile " + target.name + ": ok");
        return code;
    }

    long long package(const Target& target, const string& code) {
        string content = target.name + "\n" + code;
        for (const string& dep : target.deps) content += "\n" + dep + "=" + to_string(*artifacts.at(dep));
        log.push_back("package " + target.name + ": ok");
        return digest(content);
    }
};

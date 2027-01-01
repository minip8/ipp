#include <bits/stdc++.h>
using namespace std;

struct File {
    string name, path;
    int size;
};

struct Filter {
    virtual ~Filter() = default;
    virtual bool matches(const File& f) const = 0;
};
using FilterPtr = shared_ptr<const Filter>;

struct LargerThan : Filter {
    int size;
    explicit LargerThan(int size) : size(size) {}
    bool matches(const File& f) const override { return f.size > size; }
};

struct Extension : Filter {
    string ext;
    explicit Extension(string ext) : ext(std::move(ext)) {}
    bool matches(const File& f) const override {
        size_t dot = f.name.rfind('.');
        return dot != string::npos && dot > 0 && f.name.compare(dot + 1, string::npos, ext) == 0;
    }
};

struct AllOf : Filter {
    vector<FilterPtr> parts;
    explicit AllOf(vector<FilterPtr> parts) : parts(std::move(parts)) {}
    bool matches(const File& f) const override {
        return all_of(parts.begin(), parts.end(), [&](const FilterPtr& p) { return p->matches(f); });
    }
};

struct AnyOf : Filter {
    vector<FilterPtr> parts;
    explicit AnyOf(vector<FilterPtr> parts) : parts(std::move(parts)) {}
    bool matches(const File& f) const override {
        return any_of(parts.begin(), parts.end(), [&](const FilterPtr& p) { return p->matches(f); });
    }
};

struct Not : Filter {
    FilterPtr part;
    explicit Not(FilterPtr part) : part(std::move(part)) {}
    bool matches(const File& f) const override { return !part->matches(f); }
};

class FileSearch {
    struct Folder {
        unordered_map<string, unique_ptr<Folder>> folders;
        vector<File> files;
    };
    Folder root;
    vector<FilterPtr> filters;

    int add(FilterPtr filter) {
        filters.push_back(std::move(filter));
        return (int)filters.size() - 1;
    }

    vector<FilterPtr> pick(const vector<int>& ids) const {
        vector<FilterPtr> parts;
        for (int i : ids) parts.push_back(filters[i]);
        return parts;
    }

public:
    FileSearch(vector<string>& paths, vector<int>& sizes) {
        for (size_t i = 0; i < paths.size(); i++) {
            Folder* at = &root;
            size_t from = 1;
            for (size_t slash; (slash = paths[i].find('/', from)) != string::npos; from = slash + 1) {
                auto& next = at->folders[paths[i].substr(from, slash - from)];
                if (!next) next = make_unique<Folder>();
                at = next.get();
            }
            at->files.push_back({paths[i].substr(from), paths[i], sizes[i]});
        }
    }

    int largerThan(int bytes) { return add(make_shared<LargerThan>(bytes)); }
    int extension(string ext) { return add(make_shared<Extension>(ext)); }
    int allOf(vector<int>& ids) { return add(make_shared<AllOf>(pick(ids))); }
    int anyOf(vector<int>& ids) { return add(make_shared<AnyOf>(pick(ids))); }
    int negate(int filter) { return add(make_shared<Not>(filters[filter])); }

    vector<string> find(string folder, int filter) {
        const Folder* at = &root;
        stringstream names(folder.substr(1));
        for (string name; getline(names, name, '/');) {
            auto it = at->folders.find(name);
            if (it == at->folders.end()) return {};
            at = it->second.get();
        }
        const Filter& wanted = *filters[filter];
        vector<string> found;
        vector<const Folder*> todo{at};
        while (!todo.empty()) {
            at = todo.back();
            todo.pop_back();
            for (const File& f : at->files)
                if (wanted.matches(f)) found.push_back(f.path);
            for (auto& [name, next] : at->folders) todo.push_back(next.get());
        }
        sort(found.begin(), found.end());
        return found;
    }
};

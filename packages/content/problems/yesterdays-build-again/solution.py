def digest(text: str) -> int:
    """A number that stands for the text."""
    value = 7
    for c in text:
        value = (value * 131 + ord(c)) % 1000000007
    return value


class Target:
    def __init__(self, name, sources, deps, flags):
        self.name = name
        self.sources = sources  # paths
        self.deps = deps  # names of other targets
        self.flags = flags


class BuildServer:
    def __init__(self, compiler: str):
        self.compiler = compiler
        self.files = {}  # path -> text
        self.targets = {}
        self.cache = {}  # key -> artifact
        self.artifacts = {}  # of the targets that this build is done with; None for a failed one
        self.log = []

    def setCompiler(self, version: str) -> None:
        self.compiler = version

    def setFile(self, path: str, text: str) -> None:
        self.files[path] = text

    def setTarget(self, name: str, sources: list[str], deps: list[str], flags: list[str]) -> None:
        self.targets[name] = Target(name, sources, deps, flags)

    def build(self, name: str) -> list[str]:
        self.log = []
        self.artifacts = {}
        self._run(self.targets[name])
        artifact = self.artifacts[name]
        self.log.append(f"{name} = {'nothing' if artifact is None else artifact}")
        return self.log

    def _run(self, target):
        if target.name in self.artifacts:
            return
        for dep in target.deps:
            self._run(self.targets[dep])
        if any(self.artifacts[dep] is None for dep in target.deps):
            self.log.append(f"skip {target.name}")
            self.artifacts[target.name] = None
            return
        key = self._key(target)
        if key in self.cache:
            self.log.append(f"fetch {target.name}: hit")
            self.artifacts[target.name] = self.cache[key]
            return
        self.log.append(f"fetch {target.name}: miss")
        artifact = None
        code = self._compile(target)
        if code is not None:
            artifact = self._package(target, code)
            self.cache[key] = artifact
        self.artifacts[target.name] = artifact

    def _key(self, target):
        """Says which artifact in the cache belongs to the target as it is now."""
        parts = [target.name, self.compiler]
        parts += target.flags
        for path in target.sources:
            parts.append(path)
            parts.append(self.files[path])
        for dep in target.deps:
            parts.append(str(self.artifacts[dep]))
        return digest("\n".join(parts))

    def _compile(self, target):
        """Returns the code, or None if a file has an error."""
        code = [self.compiler, "".join(f + " " for f in target.flags)]
        for path in target.sources:
            text = self.files[path].split("#")[0]  # a comment goes up to the end
            if "error" in text:
                self.log.append(f"compile {target.name}: error in {path}")
                return None
            code.append(path + "=" + text)
        self.log.append(f"compile {target.name}: ok")
        return code

    def _package(self, target, code):
        content = [target.name] + code
        for dep in target.deps:
            content.append(dep + "=" + str(self.artifacts[dep]))
        self.log.append(f"package {target.name}: ok")
        return digest("\n".join(content))

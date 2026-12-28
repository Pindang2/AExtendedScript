"""Package the verified Windows build, standalone docs, and MIT sources."""
from hashlib import sha256
from pathlib import Path, PurePosixPath
import posixpath
import re
import struct
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs/release"
LANGUAGES = ("en", "ko", "ja", "zh-CN", "id")
PUBLIC_DOCS = (
    "README.md", "SUPPORT.md", "API.md", "COMMANDS.md", "EXAMPLES.md", "VERIFICATION.md", "THIRD-PARTY.md",
    "DEVELOPER.md", "LLM-AGENTS.md", "PROPERTY-MANAGER.md",
)
EXAMPLE_VERIFIER = "AExtendedScript-VerifyExamples.jsx"
EXAMPLE_TEMPLATE = "tests/release_examples_body.jsx.in"
GRADIENT_READER = "tools/gradient_snapshot.py"
SKILL = ".agents/skills/aextendedscript"
SKILL_EXAMPLES = {
    "DEVELOPER.md": ("require-aex", "capture-png", "edit-levels-gamma-at-key"),
    "LLM-AGENTS.md": ("add-verified-reds-key",),
    "EXAMPLES.md": ("quick-start", "new-shape", "timeline"),
    "PROPERTY-MANAGER.md": ("insert-slider-key", "write-shape-gradient"),
}
SOURCE_PATTERNS = (
    "AExtendedScript.sln", ".gitignore", "build/*.vcxproj", "build/*.props",
    "include/aex/*.h", "include/aex/*.hpp", "resources/*.rc", "resources/*.r",
    "src/*.cpp", "scripts/AExtendedScript.jsx", "scripts/AppCommand.jsx",
    "tests/*.cpp", "tests/*.js", "tests/*.jsx", "tests/*.py", EXAMPLE_TEMPLATE,
    "tools/build.ps1", "tools/install.ps1", "tools/package_release.py", GRADIENT_READER,
)


def checksums(files: dict[str, bytes]) -> bytes:
    return "".join(f"{sha256(data).hexdigest()}  {name}\n" for name, data in sorted(files.items())).encode("ascii")


def check_doc_paths(files: dict[str, bytes]) -> None:
    for name, data in files.items():
        if not name.endswith(".md"):
            continue
        for link in re.findall(r"\]\(([^)]+)\)", data.decode("utf-8-sig")):
            link = link.split("#", 1)[0]
            if not link or "://" in link:
                continue
            target = posixpath.normpath(str(PurePosixPath(name).parent / link))
            if target not in files:
                raise ValueError(f"{name} has an unresolved package link: {link}")


def write_zip(target: Path, files: dict[str, bytes]) -> None:
    payloads = {**files, "SHA256SUMS.txt": checksums(files)}
    check_doc_paths(payloads)
    temporary = target.with_suffix(".zip.tmp")
    with ZipFile(temporary, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(payloads.items()):
            entry = ZipInfo(name)
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(temporary, "r") as archive:
        if archive.testzip() or archive.namelist() != sorted(payloads):
            raise ValueError(f"Archive failed integrity checks: {target.name}")
        for name, data in payloads.items():
            if archive.read(name) != data:
                raise ValueError(f"Archive content changed: {name}")
    temporary.replace(target)


def jsx_blocks(document: bytes) -> list[bytes]:
    return re.findall(rb"^```jsx[ \t]*\r?\n(.*?)^```[ \t]*\r?$", document, re.M | re.S)


def command_entries(document: bytes) -> list[tuple[str, str, str]]:
    return re.findall(r'^\| \x60([\w.]+)\x60 \| ([^|]+) \| (\d+) \|',
                      document.decode("utf-8-sig"), re.M)


def build_example_verifier(docs: dict[str, bytes]) -> bytes:
    examples = {
        "DEVELOPER.md": ("requireAex", "capturePng", "editLevelsGammaAtKey"),
        "LLM-AGENTS.md": ("addVerifiedRedsKey",),
        "PROPERTY-MANAGER.md": ("insertSliderKey", "writeShapeGradient"),
    }
    blocks = []
    for guide, functions in examples.items():
        snippets = jsx_blocks(docs[f"en/{guide}"])
        if len(snippets) != len(functions) or any(
            not snippet.startswith(f"function {name}(".encode("ascii"))
            for snippet, name in zip(snippets, functions)
        ):
            raise ValueError(f"{guide} has unexpected JSX examples")
        blocks.extend(snippets)

    template = (ROOT / EXAMPLE_TEMPLATE).read_bytes()
    marker = b"    // @GUIDE_EXAMPLES@"
    if template.count(marker) != 1:
        raise ValueError(f"{EXAMPLE_TEMPLATE} must contain one example marker")
    return template.replace(marker, b"\n".join(blocks))


def main() -> None:
    wrapper = (ROOT / "scripts/AExtendedScript.jsx").read_text(encoding="utf-8-sig")
    version = re.search(r'\bvar api\s*=\s*\{\s*version:\s*"(\d+\.\d+\.\d+)"', wrapper).group(1)
    binary = (ROOT / "dist/Release/AExtendedScript.aex").read_bytes()
    pe = struct.unpack_from("<I", binary, 60)[0]
    if binary[:2] != b"MZ" or binary[pe:pe + 6] != b"PE\0\0\x64\x86":
        raise ValueError("Expected a Windows x64 AExtendedScript.aex")

    docs = {"README.md": (DOCS / "README.md").read_bytes()}
    docs.update({
        f"{lang}/{name}": (DOCS / lang / name).read_bytes()
        for lang in LANGUAGES
        for name in PUBLIC_DOCS
    })
    expected = re.search(rb'\|\s*\x60AExtendedScript\.aex\x60\s*\|\s*\x60([0-9A-F]{64})\x60',
                         docs["en/VERIFICATION.md"])
    if not expected or sha256(binary).hexdigest().upper() != expected[1].decode("ascii"):
        raise ValueError("The release binary does not match the SHA-256 in VERIFICATION.md")

    command_script = (ROOT / "scripts/AppCommand.jsx").read_text(encoding="utf-8-sig")
    runtime_commands = re.findall(r'^\s*\["([\w.]+)", "([^"]+)", (\d+),', command_script, re.M)
    for lang in LANGUAGES:
        key = f"{lang}/COMMANDS.md"
        if not runtime_commands or runtime_commands != command_entries(docs[key]):
            raise ValueError(f"{key} does not match the embedded command catalog")
        for name in ("README.md", *SKILL_EXAMPLES):
            if jsx_blocks(docs[f"{lang}/{name}"]) != jsx_blocks(docs[f"en/{name}"]):
                raise ValueError(f"{lang}/{name} must contain the verified English guide JSX")

    license_text = (ROOT / "LICENSE").read_bytes()
    verifier = build_example_verifier(docs)
    skill = {
        path.relative_to(ROOT / ".agents").as_posix(): path.read_bytes()
        for pattern in ("SKILL.md", "references/*.md", "scripts/*.jsx")
        for path in (ROOT / SKILL).glob(pattern)
    }
    if command_entries(skill["skills/aextendedscript/references/commands.md"]) != runtime_commands:
        raise ValueError("The skill command catalog does not match the embedded catalog")
    for guide, names in SKILL_EXAMPLES.items():
        examples = [skill[f"skills/aextendedscript/scripts/{name}.jsx"] for name in names]
        if examples != jsx_blocks(docs[f"en/{guide}"]):
            raise ValueError(f"The skill examples do not match en/{guide}")

    doc_entries = {f"docs/release/{name}": content for name, content in docs.items()}
    runtime = {
        "AExtendedScript.aex": binary, EXAMPLE_VERIFIER: verifier, "LICENSE.txt": license_text,
        GRADIENT_READER: (ROOT / GRADIENT_READER).read_bytes(),
        "README.md": (
            b"# AExtendedScript\n\n"
            b"[Install and use](docs/release/en/README.md) | [Languages](docs/release/README.md)\n\n"
            b"[Agent skill](skills/aextendedscript/SKILL.md) | [Run the JSX verifier](AExtendedScript-VerifyExamples.jsx)\n"
        ),
        **doc_entries,
        **skill,
    }
    sources = {
        path.relative_to(ROOT).as_posix(): path.read_bytes()
        for pattern in SOURCE_PATTERNS
        for path in ROOT.glob(pattern)
    }
    sources.update(doc_entries)
    sources[f"docs/release/{EXAMPLE_VERIFIER}"] = verifier
    for lang in LANGUAGES:
        sources[f"docs/release/{lang}/SOURCE.md"] = (DOCS / lang / "SOURCE.md").read_bytes()
    sources["README.md"] = (
        b"# AExtendedScript source\n\n"
        b"Build and test\n\n"
        b"[English](docs/release/en/SOURCE.md) | [Korean](docs/release/ko/SOURCE.md) | "
        b"[Japanese](docs/release/ja/SOURCE.md) | [Simplified Chinese](docs/release/zh-CN/SOURCE.md) | "
        b"[Indonesian](docs/release/id/SOURCE.md)\n\n"
        b"[User documentation](docs/release/README.md) | "
        b"[Agent skill](" + SKILL.encode("ascii") + b"/SKILL.md)\n"
    )
    sources.update({f".agents/{name}": content for name, content in skill.items()})
    sources["LICENSE"] = license_text

    output = ROOT / "dist/public" / version
    output.mkdir(parents=True, exist_ok=True)
    binary_zip = output / f"AExtendedScript-{version}-windows-x64.zip"
    source_zip = output / f"AExtendedScript-{version}-source.zip"
    skill_zip = output / "aextendedscript.zip"
    write_zip(binary_zip, runtime)
    write_zip(source_zip, sources)
    skill_root = "skills/"
    write_zip(skill_zip, {"LICENSE.txt": license_text, **{
        name.removeprefix(skill_root): data for name, data in skill.items()
    }})
    (output / "SHA256SUMS.txt").write_bytes(checksums({
        file.name: file.read_bytes() for file in (binary_zip, source_zip, skill_zip)
    }))
    print(f"Packed {version}: {binary_zip.name}, {source_zip.name}, and {skill_zip.name}")


if __name__ == "__main__":
    main()

"""Bundle the local app into a standalone HTML file. Python 3.10+, no dependencies."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
DEFAULT = ROOT / "双击打开万物皆可送.html"


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8-sig")


def notices(root: Path) -> str:
    files = [root / "LICENSE", *sorted((root / "vendor").glob("*LICENSE*.txt"))]
    sections = [f"{file.relative_to(root).as_posix()}\n{read(file)}" for file in files]
    # A double hyphen could terminate a comment before the end of a notice.
    text = re.sub(r"-(?=-)", "- ", "\n\n".join(sections))
    return f"\n<!--\n{text}\n-->\n"


class Bundle(HTMLParser):
    """Edit just the referenced tags, preserving the rest of index.html verbatim."""

    def __init__(self, root: Path):
        super().__init__(convert_charrefs=False)
        self.root = root
        self.page = read(root / "index.html")
        self.starts = [0, *(m.end() for m in re.finditer("\n", self.page))]
        self.parts = []
        self.cursor = 0
        self.licensed = False

    def replace(self, size: int, value: str) -> None:
        line, column = self.getpos()
        start = self.starts[line - 1] + column
        self.parts.extend([self.page[self.cursor:start], value])
        self.cursor = start + size

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "script" and "src" in attr:
            path = attr["src"] or ""
            if not re.fullmatch(r"(?:\./)?(?:src|vendor)/[\w.-]+\.js", path):
                raise ValueError(f"Expected a local JS file under src/ or vendor/: {path!r}")
            # Keep the original closing tag. A literal end tag inside JS strings
            # would otherwise close the script in the HTML tokenizer.
            js = re.sub(r"</(?=script)", r"<\\/", read(self.root / path), flags=re.I)
            self.replace(len(self.get_starttag_text()), f"<script>\n{js}\n")
        elif tag == "link" and "stylesheet" in (attr.get("rel") or "").lower().split():
            path = attr.get("href") or ""
            if not re.fullmatch(r"(?:\./)?src/[\w.-]+\.css", path):
                raise ValueError(f"Expected a local stylesheet under src/: {path!r}")
            css = re.sub(r"</(?=style)", r"<\\/", read(self.root / path), flags=re.I)
            self.replace(len(self.get_starttag_text()), f"<style>\n{css}\n</style>")

    def handle_endtag(self, tag):
        if tag == "body" and not self.licensed:
            self.replace(0, notices(self.root))
            self.licensed = True

    def render(self) -> str:
        self.feed(self.page)
        self.close()
        self.parts.append(self.page[self.cursor:])
        if not self.licensed:
            self.parts.append(notices(self.root))
        return "".join(self.parts)


def build(output: Path = DEFAULT, root: Path = ROOT) -> None:
    output = output.resolve()
    if output in (root / "index.html", root / "LICENSE"):
        raise ValueError("Use a separate output file to preserve the source files.")
    data = Bundle(root).render().encode("utf-8")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(data)
    print(f"{output} ({len(data):,} bytes)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT, help="Destination HTML path")
    try:
        build(parser.parse_args().output)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))

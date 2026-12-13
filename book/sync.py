#!/usr/bin/env python3
"""Write four book chapters from the matching site pages; --check fails when one differs.

    python3 book/sync.py [--check]
"""
import re
import sys
from pathlib import Path

BOOK = Path(__file__).resolve().parent
PAGES = BOOK.parent / "site/content/docs"
CHAPTERS = ("install", "cli", "limitations", "privacy-security")
SITE = "https://withsay.ai/docs"


def link(m):
    """A site-absolute link: a synced page is a book chapter, anything else stays on the site."""
    page, anchor = m[1].rstrip("/"), m[2] or ""
    return f"]({page}.md{anchor})" if page in CHAPTERS else f"]({SITE}/{page}/{anchor})"


def chapter(name, mdx):
    front, body = re.match(r"---\n(.*?)\n---\n(.*)", mdx, re.S).groups()
    title = re.search(r"^title:[ \t]*(.+)$", front, re.M)[1].strip().strip("\"'")
    out = [f"<!-- Written by book/sync.py from site/content/docs/{name}.mdx; edit that file. -->", f"# {title}"]
    fence = False
    for line in body.split("\n"):
        mark = re.match(r"(\s*(?:```|~~~))(\S*)", line)
        if mark:
            line = mark[1] + ("" if fence else mark[2])
            fence = not fence
        elif not fence:
            if re.match(r"(import|export) |\s*\{/\*.*\*/\}\s*$|\s*</?[A-Z][^<>]*>\s*$", line):
                continue
            if re.match(r"\s*</?[A-Z]", line):
                sys.exit(f"sync: {name}.mdx has a component this script cannot drop: {line.strip()}")
            line = re.sub(r"\]\(/([^)#\s]*)(#[^)\s]*)?\)", link, line)
        out.append(line)
    return "\n".join(out).rstrip() + "\n"


_PAGE = """---
title: T
---
<Callout>
[a](/cli#b) [c](/concepts/unlearn) [d](#e)
```sh first-receipt exit=2
[f](/cli)
```
"""
assert chapter("x", _PAGE).split("\n")[1:] == [
    "# T", "[a](cli.md#b) [c](https://withsay.ai/docs/concepts/unlearn/) [d](#e)", "```sh", "[f](/cli)", "```", ""]


def main(argv):
    check = argv == ["--check"]
    if argv and not check:
        sys.exit("usage: sync.py [--check]")
    stale = []
    for name in CHAPTERS:
        want = chapter(name, (PAGES / f"{name}.mdx").read_text(encoding="utf-8"))
        path = BOOK / "src" / f"{name}.md"
        if check:
            if not path.exists() or path.read_text(encoding="utf-8") != want:
                stale.append(f"src/{name}.md")
        else:
            path.write_text(want, encoding="utf-8", newline="\n")
    if stale:
        sys.exit(f"sync: out of date: {', '.join(stale)}; run `python3 book/sync.py`")
    print(f"sync: {len(CHAPTERS)} chapters {'match' if check else 'written'}")


if __name__ == "__main__":
    main(sys.argv[1:])

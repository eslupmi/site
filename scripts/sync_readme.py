#!/usr/bin/env python3
import html, os, pathlib, re, urllib.request

def fetch(var):
    return urllib.request.urlopen(os.environ[var]).read().decode()

text = re.search(r"## Quick start\n+(.*)\Z", fetch("IMPULSE_README"), re.S).group(1).strip()
# Features come from master, so the site shows only released ones.
features = re.search(r"## Features\n+(.*?)(?=\n## )", fetch("IMPULSE_FEATURES_README"), re.S).group(1)

def md(s):
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2" class="brand-color">\1</a>', s)
    return s.replace("https://docs.impulse.bot", "/docs").replace("https://impulse.bot/docs", "/docs")

lines, out, para, i = text.splitlines(), [], [], 0

def flush():
    if para:
        out.append("<p>" + md(" ".join(para)) + "</p>")
        para.clear()

while i < len(lines):
    line = lines[i]
    if line.startswith("```"):
        flush()
        i += 1
        code = []
        while i < len(lines) and not lines[i].startswith("```"):
            code.append(lines[i])
            i += 1
        i += 1
        body = "\n".join(
            '<span class="c1">' + html.escape(line) + "</span>" if re.match(r"\s*#", line) else html.escape(line)
            for line in code
        )
        out.append('<div class="highlight"><pre><code>' + body + "</code></pre></div>")
        continue
    if line.startswith("### "):
        flush()
        out.append("<h3>" + md(line[4:].strip()) + "</h3>")
    elif line.strip():
        para.append(line.strip())
    else:
        flush()
    i += 1
flush()

def fill(file, marker, body):
    path = pathlib.Path(file)
    start, end = f"<!-- {marker} -->", f"<!-- /{marker} -->"
    block = start + "\n" + body + "\n" + end
    text, count = re.subn(re.escape(start) + r".*?" + re.escape(end), lambda _: block, path.read_text(), count=1, flags=re.S)
    if not count:
        raise SystemExit(f"{marker} markers not found in {file}")
    path.write_text(text)

items = [f"<p>{md(line[2:].strip())}</p>" for line in features.splitlines() if line.startswith("- ")]
if not items:
    raise SystemExit("No features found in README")

fill("content/quick-start.md", "QUICKSTART", "\n".join(out))
fill("content/_index.md", "FEATURES", "\n".join(items))

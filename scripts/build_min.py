#!/usr/bin/env python3
"""Build (or verify) minified production CSS & JS bundles from readable sources.

Sources stay human-readable and commented; production HTML loads the .min.*
files so visitors never download ~47 KB of English comments on the critical path.
Run `python3 scripts/build_min.py` after editing styles.css, script.js,
assets/glyph-field.js, or archive/styles-retro.css.
Run `python3 scripts/build_min.py --check` in CI / scripts/verify_site.py to
guarantee the .min.* bundles never drift from source.
"""
import gzip
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

CSS_TARGETS = [
    ("styles.css", "styles.min.css"),
    ("archive/styles-retro.css", "archive/styles-retro.min.css"),
]
JS_TARGETS = [
    ("script.js", "script.min.js"),
    ("assets/glyph-field.js", "assets/glyph-field.min.js"),
]
INLINE_HTML = "index.html"
INLINE_START = "<!-- INLINE-CSS:START -->"
INLINE_END = "<!-- INLINE-CSS:END -->"


def minify_css(src: str) -> str:
    """Comment- and whitespace-stripping CSS minifier that preserves strings and calc()."""
    out = []
    i, n = 0, len(src)
    while i < n:
        ch = src[i]
        # Preserve single/double quoted strings verbatim
        if ch in ("'", '"'):
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == ch:
                    j += 1
                    break
                j += 1
            out.append(src[i:j])
            i = j
            continue
        # Strip /* ... */ comments
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            end = src.find("*/", i + 2)
            i = n if end == -1 else end + 2
            continue
        # Collapse whitespace runs to a single space
        if ch.isspace():
            while i < n and src[i].isspace():
                i += 1
            out.append(" ")
            continue
        out.append(ch)
        i += 1

    # Re-scan token chunks outside quoted strings to tighten punctuation safely.
    # Never strip spaces around '+' or '-' because calc(50% + 12px) requires them.
    s = "".join(out)
    res = []
    i, n = 0, len(s)
    buf = []

    def flush_buf():
        if not buf:
            return
        chunk = "".join(buf)
        buf.clear()
        chunk = re.sub(r"\s*([{};:,>~])\s*", r"\1", chunk)
        chunk = re.sub(r"\s*\(\s*", "(", chunk)
        chunk = re.sub(r"\s*\)", ")", chunk)
        # Restore required space after CSS keywords/functions before '(' such as `and (`, `not (`, `or (`
        chunk = re.sub(r"\b(and|or|not|only)\(", r"\1 (", chunk)
        # Restore required space before `:` in `html :is(...)` / descendant pseudo-classes when preceded by space
        chunk = chunk.replace(";}", "}")
        res.append(chunk)

    # Actually keep descendant pseudo-class spaces safe: only strip spaces around `{`, `}`, `;`, `,`, `>`, `~`
    # and around `:` ONLY when inside declarations (not selectors like `div :is(...)`)!
    buf.clear()
    res.clear()
    depth = 0
    in_at_parens = 0
    while i < n:
        ch = s[i]
        if ch in ("'", '"'):
            j = i + 1
            while j < n:
                if s[j] == "\\":
                    j += 2
                    continue
                if s[j] == ch:
                    j += 1
                    break
                j += 1
            res.append(s[i:j])
            i = j
            continue
        if ch == "{":
            if res and res[-1] == " ":
                res.pop()
            res.append("{")
            depth += 1
            i += 1
            if i < n and s[i] == " ":
                i += 1
            continue
        if ch == "}":
            if res and res[-1] == " ":
                res.pop()
            if res and res[-1] == ";":
                res.pop()
            res.append("}")
            depth = max(0, depth - 1)
            i += 1
            if i < n and s[i] == " ":
                i += 1
            continue
        if ch in (";", ","):
            if res and res[-1] == " ":
                res.pop()
            res.append(ch)
            i += 1
            if i < n and s[i] == " ":
                i += 1
            continue
        if ch == ":" and depth > 0:
            # Inside declaration block: safe to drop space AFTER ':' (e.g. `color: #fff` -> `color:#fff`),
            # and BEFORE ':' only if not preceded by space-selector (actually inside @media `depth` is 1
            # and nested selectors like `@media (...) { html :is(...) }` exist! Only trim space AFTER ':').
            res.append(":")
            i += 1
            if i < n and s[i] == " ":
                i += 1
            continue
        if ch in (">", "~"):
            if res and res[-1] == " ":
                res.pop()
            res.append(ch)
            i += 1
            if i < n and s[i] == " ":
                i += 1
            continue
        if ch == " ":
            if not res or res[-1] in (" ", "{", "}", ";", ",", ">", "~", "("):
                i += 1
                continue
        res.append(ch)
        i += 1

    text = "".join(res).strip()
    assert text.count("{") == text.count("}"), f"Unbalanced CSS braces: {text.count('{')} vs {text.count('}')}"
    return text + "\n"


REGEX_PREV_KEYWORDS = {
    "return", "case", "throw", "in", "of", "typeof", "void",
    "delete", "new", "else", "do", "yield", "await",
}
REGEX_PREV_CHARS = set("([{:;,=!?&|^~+-*%<>")


def _can_start_regex(prev_tok: str) -> bool:
    if not prev_tok:
        return True
    if prev_tok in REGEX_PREV_KEYWORDS:
        return True
    if prev_tok in ("++", "--"):
        return False
    return prev_tok[-1] in REGEX_PREV_CHARS


def minify_js(src: str) -> str:
    """Safe, lexer-based JS comment & redundant-whitespace stripper (ASI-safe)."""
    out = []
    i, n = 0, len(src)
    prev_tok = ""
    tpl_brace_stack = []  # nesting depth of ${ ... } inside template literals

    def skip_string(idx: int, quote: str) -> int:
        j = idx + 1
        while j < n:
            if src[j] == "\\":
                j += 2
                continue
            if src[j] == quote:
                return j + 1
            j += 1
        return n

    def skip_regex(idx: int) -> int:
        j = idx + 1
        in_class = False
        while j < n:
            c = src[j]
            if c == "\\":
                j += 2
                continue
            if c == "[":
                in_class = True
            elif c == "]":
                in_class = False
            elif c == "/" and not in_class:
                j += 1
                while j < n and src[j].isalpha():
                    j += 1
                return j
            j += 1
        return n

    def scan_template_chunk(idx: int) -> int:
        """Scan from opening ` or resuming } of ${...} until next ${ or closing `."""
        j = idx + 1
        while j < n:
            c = src[j]
            if c == "\\":
                j += 2
                continue
            if c == "`":
                out.append(src[idx:j + 1])
                return j + 1
            if c == "$" and j + 1 < n and src[j + 1] == "{":
                out.append(src[idx:j + 2])
                tpl_brace_stack.append(0)
                return j + 2
            j += 1
        out.append(src[idx:n])
        return n

    while i < n:
        ch = src[i]

        # Template literal start
        if ch == "`":
            i = scan_template_chunk(i)
            prev_tok = "`"
            continue

        # Closing brace of ${...} inside template literal
        if ch == "}" and tpl_brace_stack:
            if tpl_brace_stack[-1] == 0:
                tpl_brace_stack.pop()
                i = scan_template_chunk(i)
                prev_tok = "`"
                continue
            tpl_brace_stack[-1] -= 1
            out.append("}")
            prev_tok = "}"
            i += 1
            continue

        if ch == "{" and tpl_brace_stack:
            tpl_brace_stack[-1] += 1
            out.append("{")
            prev_tok = "{"
            i += 1
            continue

        # Single / double quoted string
        if ch in ("'", '"'):
            j = skip_string(i, ch)
            out.append(src[i:j])
            prev_tok = ch
            i = j
            continue

        # Comments or regex or division
        if ch == "/":
            if i + 1 < n and src[i + 1] == "/":
                nl = src.find("\n", i + 2)
                i = n if nl == -1 else nl
                continue
            if i + 1 < n and src[i + 1] == "*":
                end = src.find("*/", i + 2)
                # Preserve a newline if the block comment contained one (ASI safety)
                had_nl = "\n" in src[i + 2 : (n if end == -1 else end)]
                i = n if end == -1 else end + 2
                if had_nl:
                    out.append("\n")
                else:
                    out.append(" ")
                continue
            if _can_start_regex(prev_tok):
                j = skip_regex(i)
                out.append(src[i:j])
                prev_tok = "/re/"
                i = j
                continue

        # Whitespace: collapse horizontal runs to single space; keep at most one newline
        if ch in (" ", "\t", "\r", "\n"):
            has_nl = False
            while i < n and src[i] in (" ", "\t", "\r", "\n"):
                if src[i] == "\n":
                    has_nl = True
                i += 1
            if has_nl:
                if out and out[-1] == " ":
                    out.pop()
                if out and out[-1] != "\n":
                    out.append("\n")
            else:
                if out and out[-1] not in (" ", "\n", "(", "[", "{", ",", ";"):
                    out.append(" ")
            continue

        # Identifiers / keywords
        if ch.isalpha() or ch in ("_", "$"):
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in ("_", "$")):
                j += 1
            tok = src[i:j]
            out.append(tok)
            prev_tok = tok
            i = j
            continue

        # Two-char increment/decrement for regex disambiguation
        if ch in ("+", "-") and i + 1 < n and src[i + 1] == ch:
            out.append(src[i:i + 2])
            prev_tok = src[i:i + 2]
            i += 2
            continue

        out.append(ch)
        prev_tok = ch
        i += 1

    # Drop empty lines & trailing spaces per line; keep newlines for 100% ASI safety
    lines = []
    for line in "".join(out).splitlines():
        s = line.strip()
        if s:
            lines.append(s)
    return "\n".join(lines) + "\n"


def sync_inline_css(css_min: str, check_only: bool) -> bool:
    """Keep index.html's inline <style id="site-css"> byte-identical to styles.min.css."""
    html_path = ROOT / INLINE_HTML
    html = html_path.read_text(encoding="utf-8")
    s_idx = html.find(INLINE_START)
    e_idx = html.find(INLINE_END)
    if s_idx == -1 or e_idx == -1 or e_idx < s_idx:
        raise RuntimeError(f"Missing {INLINE_START} / {INLINE_END} markers in {INLINE_HTML}")
    replacement = f'{INLINE_START}<style id="site-css">{css_min.strip()}</style>{INLINE_END}'
    updated = html[:s_idx] + replacement + html[e_idx + len(INLINE_END):]
    if check_only:
        return updated == html
    if updated != html:
        html_path.write_text(updated, encoding="utf-8")
    raw_gz = len(gzip.compress(updated.encode("utf-8"), 9)) / 1024
    print(f"HTML {INLINE_HTML:27s} inline styles.min.css -> {raw_gz:5.1f} KB gz total")
    return True


def main() -> int:
    check_only = "--check" in sys.argv[1:]
    node = shutil.which("node")
    stale = []
    main_css_min = ""
    for src_rel, dst_rel in CSS_TARGETS:
        src = ROOT / src_rel
        dst = ROOT / dst_rel
        built = minify_css(src.read_text(encoding="utf-8"))
        if src_rel == "styles.css":
            main_css_min = built
        if check_only:
            if not dst.exists() or dst.read_text(encoding="utf-8") != built:
                stale.append(dst_rel)
        else:
            dst.write_text(built, encoding="utf-8")
            raw_gz = len(gzip.compress(src.read_bytes(), 9)) / 1024
            min_gz = len(gzip.compress(built.encode("utf-8"), 9)) / 1024
            print(f"CSS {src_rel:28s} -> {dst_rel:32s} {raw_gz:5.1f} -> {min_gz:5.1f} KB gz")

    if main_css_min:
        if not sync_inline_css(main_css_min, check_only):
            stale.append(f"{INLINE_HTML} (inline CSS)")

    for src_rel, dst_rel in JS_TARGETS:
        src = ROOT / src_rel
        dst = ROOT / dst_rel
        built = minify_js(src.read_text(encoding="utf-8"))
        if check_only:
            if not dst.exists() or dst.read_text(encoding="utf-8") != built:
                stale.append(dst_rel)
        else:
            dst.write_text(built, encoding="utf-8")
            if node:
                r = subprocess.run([node, "--check", str(dst)], capture_output=True, text=True)
                if r.returncode != 0:
                    print(f"SYNTAX ERROR in {dst_rel}:\n{r.stderr}", file=sys.stderr)
                    return 1
            raw_gz = len(gzip.compress(src.read_bytes(), 9)) / 1024
            min_gz = len(gzip.compress(built.encode("utf-8"), 9)) / 1024
            print(f"JS  {src_rel:28s} -> {dst_rel:32s} {raw_gz:5.1f} -> {min_gz:5.1f} KB gz")

    if check_only:
        if stale:
            print("STALE MINIFIED ASSETS (run `python3 scripts/build_min.py`):", ", ".join(stale))
            return 1
        print("min assets: OK (all bundles + inline CSS match source)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

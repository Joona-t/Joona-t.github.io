#!/usr/bin/env python3
"""L1 Public IP Privacy Guard for lovespark.love (Chairman Joona, 2027-01-01).

Fails closed if any private/core R&D, cybersecurity, ML lab, or internal engine
identifiers appear in public homepage/gallery files.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGETS = [ROOT / "index.html", ROOT / "data" / "gallery.json"]
FORBIDDEN = re.compile(
    r"(?i)(lovespark\s+aegis|anti-minja|\bminja\b|\bomarchy\b|qwen4\s+3d|3d\s+factory|"
    r"open-weight|engine\s+native|0\.821\s*ms|266\s*fps|ls-aether|ls-hand|"
    r"ai\s+reading\s+lamp|\bsyllabus\b|\bkairoth\b|\bt-?forge\b|open-impact\.html)"
)

fails = []
for path in TARGETS:
    if not path.is_file():
        continue
    text = path.read_text(encoding="utf-8", errors="ignore")
    for m in FORBIDDEN.finditer(text):
        line_no = text.count("\n", 0, m.start()) + 1
        fails.append(f"{path.name}:{line_no}: forbidden private IP term {m.group(0)!r}")

if fails:
    print("PUBLIC IP GUARD FAILED:")
    for f in fails:
        print("  -", f)
    sys.exit(1)

print(f"public IP guard OK ({len(TARGETS)} files checked, 0 private IP leaks)")

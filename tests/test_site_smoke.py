from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]

def test_index_html_valid():
    idx = ROOT / "index.html"
    assert idx.exists(), "index.html missing"
    txt = idx.read_text(encoding="utf-8", errors="ignore")
    assert len(txt) > 500
    assert "<title>" in txt.lower()

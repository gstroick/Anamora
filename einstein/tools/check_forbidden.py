"""CI guard for a subset of forbidden patterns (Coding Standards section 5).
Checks src/ for: FP-5 bare except, FP-3 float money names, FP-2 hard-coded secrets, FP-12 naive datetime.now()/utcnow().
Exit code 1 on any hit."""
import pathlib, re, sys
RULES = [("FP-5", re.compile(r"^\s*except\s*:")), ("FP-5", re.compile(r"except\s+Exception\s*:\s*pass")),
         ("FP-3", re.compile(r"\bfloat\(.*(cents|amount|price)", re.I)),
         ("FP-2", re.compile(r"(api_key|secret|password|token)\s*=\s*['\"][^'\"]{6,}['\"]", re.I)),
         ("FP-12", re.compile(r"datetime\.(utcnow|now)\(\s*\)"))]
bad = 0
for p in pathlib.Path("src").rglob("*.py"):
    for n, line in enumerate(p.read_text().splitlines(), 1):
        for fp, rx in RULES:
            if rx.search(line):
                print(f"{p}:{n}: {fp}: {line.strip()}"); bad += 1
print("forbidden-pattern check:", "FAILED" if bad else "ok")
sys.exit(1 if bad else 0)

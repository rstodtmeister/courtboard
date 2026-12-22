"""Check the Edge Functions against individually reviewed P2 diagnostics."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / ".local-tools/deno"
DENO = TOOLS / "node_modules/.bin/deno"
LOCK = Path(__file__).with_suffix(".lock").resolve()
ENV = dict(os.environ, DENO_DIR=str(TOOLS / "cache"), NO_COLOR="1", DENO_NO_UPDATE_CHECK="1")
ADMIN = "manage-admins/index.ts"

# Revisit the invite fallback as one unit. The lookup returns a narrower
# user type than the SDK, so subsequent id/email access loses narrowing.
# No runtime null dereference has been established.
TYPES = {
    (ADMIN, 165, 7, "TS2739", "user = existingUser.user;"): "lookup result lacks full SDK metadata",
    (ADMIN, 184, 20, "TS18047", '.eq("user_id", user.id)'): "possible null in admin lookup",
    (ADMIN, 196, 16, "TS18047", "user_id: user.id,"): "possible null in admin upsert",
    (ADMIN, 209, 77, "TS18047", "const assignmentError = await replaceTournamentAssignments(adminClient, user.id, tournamentIds, invitedBy);"): "possible null in assignment",
    (ADMIN, 215, 55, "TS18047", "const admin = await adminFromUser(adminClient, row, user.email ?? email);"): "possible null in response",
}
LINT = {
    ("_shared/hvv.ts", 169, 42, "no-explicit-any", "adminClient: { from: (table: string) => any },"): "HVV adapter lacks query type protection",
    ("list-hvv-tournaments/index.ts", 43, 8, "no-unused-vars", "const adminClient = createAdminClient();"): "unnecessary privileged client initialization",
    ("process-hvv-deliveries/index.ts", 6, 11, "require-await", "Deno.serve(async (req) => {"): "outer async redundant, keep waitUntil for background work",
}


def run(folder, *args):
    return subprocess.run([DENO, *args], cwd=folder, env=ENV, text=True,
                          capture_output=True, timeout=180)


def finding(folder, url, line, col, rule):
    path = Path(unquote(urlsplit(url).path))
    source = path.read_text().splitlines()[int(line) - 1].strip()
    return path.relative_to(folder).as_posix(), int(line), int(col), rule, source


def sources(folder):
    return sorted(p.relative_to(folder) for p in folder.rglob("*")
                   if p.suffix in {".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", ".cts", ".cjs"})


def inspect(folder):
    files = sources(folder)
    if not files:
        raise SystemExit("No Edge sources")
    print(f"Deno check and lint: {len(files)} files")
    check = run(folder, "check", "--no-config", "--frozen", f"--lock={LOCK}", *files)
    output = check.stdout + check.stderr
    matches = re.findall(r"^(TS\d+) \[ERROR\]:[^\n]*\n[^\n]*\n[^\n]*\n +at (file://.+):(\d+):(\d+)$", output, re.M)
    if check.returncode != int(bool(matches)) or len(matches) != output.count("[ERROR]") or (
        matches and (not output.rstrip().endswith("error: Type checking failed.")
                     or not re.search(rf"^Found {len(matches)} errors?\.$", output, re.M))
    ):
        raise SystemExit("Unexpected Deno diagnostics. Inspect deno check locally.")
    types = Counter(finding(folder, url, line, col, rule) for rule, url, line, col in matches)
    lint = run(folder, "lint", "--no-config", "--json", *files)
    if not lint.stdout:
        raise SystemExit(lint.stderr or "Deno lint failed without output")
    report = json.loads(lint.stdout)
    if report["errors"] or lint.returncode != int(bool(report["diagnostics"])):
        raise SystemExit("Unexpected Deno lint errors. Inspect deno lint locally.")
    findings = Counter(finding(folder, d["filename"], d["range"]["start"]["line"],
                               d["range"]["start"]["col"], d["code"]) for d in report["diagnostics"])
    print(f"Raw exits: check {check.returncode}, lint {lint.returncode}")
    return types + findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--probe", action="store_true", help="Inject two findings in an isolated copy")
    args = parser.parse_args()
    folder = ROOT / "supabase/functions"
    if not DENO.is_file() or run(folder, "--version").stdout.split()[:2] != ["deno", "2.5.6"]:
        raise SystemExit("Install local Deno 2.5.6 under .local-tools/deno")
    reviewed = {**TYPES, **LINT}
    expected = Counter(reviewed.keys())
    actual = inspect(folder)
    for (name, line, _, code, _), reason in reviewed.items():
        print(f"Baseline {name}:{line} {code}: {reason}")
    if expected != actual:
        for label, delta in (("New", actual - expected), ("Removed", expected - actual)):
            for name, line, col, rule, _ in delta.elements():
                print(f"{label} {name}:{line}:{col} {rule}")
        raise SystemExit("Review required")
    print("No changes to the reviewed Deno findings")
    if args.probe:
        with tempfile.TemporaryDirectory() as tmp:
            copy = Path(tmp).resolve()
            for path in sources(folder):
                (copy / path).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(folder / path, copy / path)
            (copy / "probe.ts").write_text('export const bad: number = "wrong";\nexport type Unsafe = any;\n')
            probed = inspect(copy)
            added = [(key[0], key[3]) for key in (probed - expected).elements()]
            if expected - probed or sorted(added) != [("probe.ts", "TS2322"), ("probe.ts", "no-explicit-any")]:
                raise SystemExit(f"Unexpected probe result: {added}")
            print("Probe detected TS2322 and no-explicit-any")


if __name__ == "__main__":
    main()

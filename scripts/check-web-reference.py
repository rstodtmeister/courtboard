"""Run two clean web checks from one local snapshot, optionally with scoring browsers."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web-admin"
BROWSER_TESTS = ("test-score-browser.mjs", "test-score-device-handover.mjs", "test-score-conflict-browser.mjs", "test-p3-browser.mjs", "test-p5-browser.mjs")


def run(args, cwd, env, timeout=180):
    print("+", *args, flush=True)
    result = subprocess.run(args, cwd=cwd, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, timeout=timeout)
    print(result.stdout, flush=True)
    result.check_returncode()
    return result.stdout.strip()


def snapshot(dest):
    # Include working changes and new source files, never the developer's dotenv or npm config.
    files = [WEB / name for name in ("package.json", "package-lock.json", "index.html",
                                     "tsconfig.json", "tsconfig.app.json", "vite.config.ts")]
    for folder in (WEB / "src", WEB / "tests", WEB / "public", ROOT / "supabase/functions/_shared"):
        files.extend(p for p in folder.rglob("*") if p.is_file()
                     and not any(part.startswith(".") and part != ".well-known"
                                 for part in p.relative_to(folder).parts))
    files.append(WEB / "quality/coverage-loader.mjs")
    files.append(ROOT / "supabase/functions/submit-score/index.ts")
    files.extend(ROOT / "scripts" / name for name in BROWSER_TESTS)
    for source in files:
        if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
            raise ValueError(f"Unexpected source path: {source.name}")
        target = dest / source.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)


def manifest(folder):
    return {p.relative_to(folder).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(folder.rglob("*")) if p.is_file()}


def digest(files):
    return hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()


def check(web, env):
    run(["npm", "ci", "--no-audit", "--no-fund", "--prefer-offline"], web, env)
    output = run(["npm", "run", "check"], web, env)
    groups = re.findall(r"^# tests (\d+)$", output, re.M)
    passed = re.findall(r"^# pass (\d+)$", output, re.M)
    expected = {p.name for p in (web / "tests").glob("*.test.mjs")}
    executed = re.findall(r"tests/([\w-]+\.test\.mjs)", output)
    if (not groups or "0" in groups or groups != passed or sorted(expected) != sorted(executed)
            or len(groups) != output.count("> node --test ")):
        raise SystemExit("Incomplete test run or skipped cases. Inspect npm output.")
    print("Passed per group:", groups, "total:", sum(map(int, groups)))
    files = manifest(web / "dist")
    if not {"index.html", "score-worker.js"} <= files.keys():
        raise SystemExit("Missing web entry or offline worker")
    print("dist:", len(files), "files, manifest SHA-256:", digest(files))
    return files, groups


def compare(reference, current):
    previous, counts = reference
    files, groups = current
    if counts != groups:
        raise SystemExit(f"Test counts changed: {counts} vs {groups}")
    if files != previous:
        changed = sorted(k for k in files.keys() | previous.keys() if files.get(k) != previous.get(k))
        raise SystemExit(f"Build differences: {changed}")
    print("Both builds match byte for byte.", flush=True)


class Preview(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Keep query strings out of logs.


def browser_checks(folder, env, postgres=False):
    def serve(*args):
        return Preview(*args, directory=str(folder / "web-admin/dist"))

    with ThreadingHTTPServer(("127.0.0.1", 0), serve) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            env["SCORE_PREVIEW_URL"] = f"http://127.0.0.1:{server.server_port}/"
            env["P3_PREVIEW_URL"] = env["SCORE_PREVIEW_URL"]
            failed = []
            if postgres and "test-p5-browser.mjs" not in BROWSER_TESTS:
                raise SystemExit("Missing mandatory PostgreSQL integration test")
            for name in BROWSER_TESTS:
                try:
                    if postgres and name == "test-p5-browser.mjs":
                        database_env = dict(env, PG_BIN=os.environ.get("PG_BIN", ""))
                        # Allow the 145 s Node watchdog plus initdb, pg_ctl startup and shutdown.
                        run(["bash", "scripts/p5-postgres.sh", str(folder / "scripts" / name)],
                            ROOT, database_env, timeout=360)
                    else:
                        run(["node", f"scripts/{name}"], folder, env, timeout=120)
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                    print(error, flush=True)
                    failed.append(name)
            if failed:
                raise SystemExit(f"Browser failures: {failed}")
        finally:
            server.shutdown()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", action="store_true", help="Run scoring and tournament access browser tests")
    parser.add_argument("--chrome", type=Path, help="Use a local Chrome executable for --browser")
    parser.add_argument("--postgres", action="store_true", help="Run SQL suites and persist A5 in an isolated PostgreSQL 17 cluster")
    options = parser.parse_args()
    if options.postgres and not options.browser:
        parser.error("--postgres requires --browser")
    if options.chrome and not options.browser:
        parser.error("--chrome requires --browser")
    env = {key: os.environ[key] for key in ("HOME", "PATH", "TMPDIR", "SystemRoot") if key in os.environ}
    env.update(TZ="UTC", CI="true", VITE_DATA_MODE="supabase",
               VITE_SUPABASE_URL="https://example.supabase.co", VITE_SUPABASE_ANON_KEY="synthetic-test")
    print(platform.system(), platform.release(), platform.machine())
    with tempfile.TemporaryDirectory(prefix="beach-reference-") as tmp:
        base = Path(tmp)
        env["npm_config_userconfig"] = str(base / "empty.npmrc")
        node = run(["node", "--version"], base, env)
        npm = run(["npm", "--version"], base, env)
        if (node != "v" + (WEB / ".nvmrc").read_text().strip()
                or "npm@" + npm != json.loads((WEB / "package.json").read_text())["packageManager"]):
            raise SystemExit("Use Node from web-admin/.nvmrc and npm from packageManager")
        snapshot(base / "source")
        print("Input SHA-256:", digest(manifest(base / "source")))
        first = shutil.copytree(base / "source", base / "first")
        folder = shutil.copytree(base / "source", base / "second")
        compare(check(first / "web-admin", env), check(folder / "web-admin", env))
        if options.browser:
            module = ROOT / ".local-tools/browser/node_modules/playwright/index.mjs"
            env["PLAYWRIGHT_MODULE"] = module.resolve(strict=True).as_uri()
            if options.chrome:
                env["PLAYWRIGHT_EXECUTABLE_PATH"] = str(options.chrome.resolve(strict=True))
            browser_checks(folder, env, options.postgres)
        else:
            print("Browser tests omitted (use --browser).")


if __name__ == "__main__":
    main()

"""Probe the Pages workflow locally. Requires Python 3 and Ruby's YAML library."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


ROOT = Path(__file__).resolve().parents[1]
WORKFLOW = ROOT / ".github/workflows/deploy-pages.yml"
WIKI = "python3 scripts/check-knowledge.py"
REQUIRED = {
    WIKI,
    "python3 scripts/check-pages-gate.py",
    "npm --prefix web-admin run quality",
    "python3 scripts/quality-deno.py",
    "python3 scripts/check-web-reference.py --browser --postgres",
}


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def workflow_jobs():
    # Parse, never run, the checked-out workflow.
    parsed = subprocess.check_output([
        "ruby", "-ryaml", "-rjson", "-e",
        'puts JSON.generate(YAML.safe_load(File.read(ARGV[0])).fetch("jobs"))',
        WORKFLOW,
    ])
    jobs = json.loads(parsed)
    require(set(jobs) == {"verify", "build", "deploy"}, "Expected verify, build and deploy jobs")
    for name, dependency in (("verify", None), ("build", "verify"), ("deploy", "build")):
        job = jobs[name]
        require(job.get("needs") == dependency, f"Unexpected dependency for {name}")
        for item in [job, *job["steps"]]:
            require("if" not in item and "continue-on-error" not in item,
                    f"Conditional or non-blocking job/step in {name}")
        for step in job["steps"]:
            action = step.get("uses", "").split("@")[0]
            if action in ("actions/upload-pages-artifact", "actions/deploy-pages"):
                expected = "deploy" if action == "actions/deploy-pages" else "build"
                require(name == expected, f"Unexpected {action} in {name}")
    commands = {step.get("run") for step in jobs["verify"]["steps"]}
    require(REQUIRED <= commands, f"Missing mandatory steps: {REQUIRED - commands}")
    for name, action in (("build", "actions/upload-pages-artifact"), ("deploy", "actions/deploy-pages")):
        require(any(s.get("uses", "").startswith(action + "@") for s in jobs[name]["steps"]),
                f"Missing {action}")
    return jobs


def probe(jobs):
    # Exercise one real check with valid and broken input. Model only the
    # unconditional needs chain above; never invoke an upload or deploy action.
    with tempfile.TemporaryDirectory(prefix="pages-probe-") as directory:
        root = Path(directory)
        (root / "scripts").mkdir()
        shutil.copyfile(ROOT / "scripts/check-knowledge.py", root / "scripts/check-knowledge.py")
        (root / "knowledge/wiki").mkdir(parents=True)
        for file in ("AGENTS.md", "knowledge/README.md", "knowledge/wiki/index.md"):
            (root / file).touch()
        for broken in (False, True):
            if broken:
                (root / "knowledge/wiki/index.md").write_text("[Missing](missing.md)", encoding="utf-8")
            check = subprocess.run([sys.executable, "scripts/check-knowledge.py"], cwd=root,
                                   text=True, capture_output=True, timeout=30)
            require(check.returncode == int(broken) and (not broken or "missing.md" in check.stderr),
                    "Unexpected fixture result")
            eligible = {"verify": check.returncode == 0}
            for name in ("build", "deploy"):
                eligible[name] = eligible[jobs[name]["needs"]]
                require(eligible[name] == (not broken), f"Incorrect eligibility for {name}")
            print(f"Wiki exit {check.returncode}, simulated eligibility {eligible}")


if __name__ == "__main__":
    probe(workflow_jobs())

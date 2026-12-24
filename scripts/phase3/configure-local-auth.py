#!/usr/bin/env python3
"""Prepare Auth settings for the existing loopback staging project."""
import argparse
import json
import os
from pathlib import Path
import re
import tempfile

TOKEN = re.compile(r'"(?:\\.|[^"\\])*"|//[^\r\n]*|/\*[\s\S]*?\*/|\s+|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[^\s]', re.ASCII)


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSONC key: {key}")
        result[key] = value
    return result


def parse_jsonc(source):
    tokens = [m[0] for m in TOKEN.finditer(source)
              if not m[0].isspace() and not m[0].startswith(("//", "/*"))]
    return json.loads(" ".join(value for i, value in enumerate(tokens)
                              if not (value == "," and tokens[i + 1:i + 2] in [["}"], ["]"]])),
                      object_pairs_hook=unique_object)


def replace(path, contents, mode):
    fd, temp = tempfile.mkstemp(prefix=".phase3-", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as output:
            output.write(contents)
        os.chmod(temp, mode)
        os.replace(temp, path)
    finally:
        Path(temp).unlink(missing_ok=True)


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--stage", type=Path, default=Path.home() / "focusroom-phase2-stage")
    cli.add_argument("--apply", action="store_true", help="Write configuration and templates")
    args = cli.parse_args()
    folder = args.stage.expanduser() / "supabase"
    config = folder / "config.jsonc"
    source = config.read_bytes()
    settings = parse_jsonc(source.decode())
    if (settings["project_id"], settings["db"]["major_version"], settings["db"]["port"],
            settings["api"]["port"], settings["studio"]["port"], settings["local_smtp"]["port"]) != (
            "focusroom-phase2-stage", 17, 54322, 54321, 54323, 54324):
        raise ValueError("Expected the existing FocusRoom PostgreSQL 17 loopback staging project")
    auth = settings["auth"]
    email = auth["email"]
    auth.update(site_url="http://127.0.0.1:3000", enable_signup=True, minimum_password_length=12)
    for path in ("/auth/callback", "/auth/confirm"):
        destination = auth["site_url"] + path
        if destination not in auth["additional_redirect_urls"]:
            auth["additional_redirect_urls"].append(destination)
    auth["rate_limit"]["email_sent"] = 60
    email.update(enable_signup=True, enable_confirmations=True, secure_password_change=True,
                 double_confirm_changes=True, max_frequency="1s")
    auth["mfa"]["totp"].update(enroll_enabled=True, verify_enabled=True)
    templates = Path(__file__).resolve().parents[2] / "docs" / "phase3-email"
    files = {}
    subjects = {
        "confirmation": "Confirm your AI FocusRoom account",
        "recovery": "Reset your AI FocusRoom password",
        "email_change": "Confirm your AI FocusRoom email change",
    }
    for name, subject in subjects.items():
        relative = f"templates/focusroom-phase3-branded-{name}.html"
        email.setdefault("template", {})[name] = {"subject": subject, "content_path": "./supabase/" + relative}
        files[folder / relative] = (templates / f"{name}.html").read_bytes()
    rendered = (json.dumps(settings, indent=2, ensure_ascii=False) + "\n").encode()
    if parse_jsonc(rendered.decode()) != settings:
        raise ValueError("Configuration did not round-trip")
    for path, data in files.items():
        if path.exists() and path.read_bytes() != data:
            raise ValueError(f"Refusing to overwrite different template: {path.name}")
    if not args.apply:
        print("Validated proposed local Auth config. No files written.")
        return
    backup = folder / "config.before-phase3.jsonc"
    if not backup.exists():
        fd = os.open(backup, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as output:
            output.write(source)
    (folder / "templates").mkdir(exist_ok=True)
    for path, data in files.items():
        if not path.exists():
            replace(path, data, 0o600)
    if source != rendered:
        replace(config, rendered, 0o600)
    print("Validated and updated local Auth config and templates. The original backup was preserved.")


if __name__ == "__main__":
    main()

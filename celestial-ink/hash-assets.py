#!/usr/bin/env python3
"""Give every backdrop asset a name that contains a hash of its own contents,
and rewrite every reference to it.

Why this exists: the plates are cached for a day and the overlay for a week,
while the HTML, CSS and sky.js revalidate on every request. Publish new art
under the old names and a returning visitor gets the new stylesheet with last
week's overlay -- a sky asking to be drawn by layers their cached file does not
contain, so half of it disappears and reloading does not help, because nothing
is stale as far as the browser is concerned.

A name that changes when the bytes change makes that impossible: a URL always
means one exact drawing, and anything else is simply a different URL.

usage: hash-assets.py <public-dir> [--check]
       --check reports what would change and exits 1 if anything would.
"""
import hashlib
import pathlib
import re
import sys

# Files to hash, and the files that refer to them.
ASSET_GLOB = "celestial-*"
REFERRERS = ("style.css", "sky.js")
HASH_LEN = 8
# <stem>.<8 hex>.<ext>, the shape this script writes.
HASHED = re.compile(r"^(?P<stem>.+)\.(?P<hash>[0-9a-f]{%d})\.(?P<ext>[^.]+)$" % HASH_LEN)


def split_name(path):
    """-> (stem, ext), with any hash this script added already removed."""
    m = HASHED.match(path.name)
    if m:
        return m.group("stem"), m.group("ext")
    return path.stem, path.suffix.lstrip(".")


def main(public, check=False):
    public = pathlib.Path(public)
    assets = sorted(p for p in public.glob(ASSET_GLOB) if p.is_file())
    if not assets:
        sys.exit(f"no {ASSET_GLOB} files in {public}")

    renames = {}   # stem -> (old name, new name, ext)
    for p in assets:
        stem, ext = split_name(p)
        digest = hashlib.sha256(p.read_bytes()).hexdigest()[:HASH_LEN]
        new = f"{stem}.{digest}.{ext}"
        if new != p.name:
            renames[stem + "." + ext] = (p.name, new)

    text_changes = []
    for name in REFERRERS:
        f = public / name
        if not f.exists():
            continue
        src = out = f.read_text()
        for p in assets:
            stem, ext = split_name(p)
            digest = hashlib.sha256(p.read_bytes()).hexdigest()[:HASH_LEN]
            # Match the asset under any name it may currently carry -- hashed
            # with an old hash, or not hashed at all.
            pattern = re.compile(r"/" + re.escape(stem) + r"(?:\.[0-9a-f]{%d})?\." % HASH_LEN
                                 + re.escape(ext) + r"\b")
            out = pattern.sub(f"/{stem}.{digest}.{ext}", out)
        if out != src:
            text_changes.append((name, sum(1 for a, b in zip(src.split("\n"), out.split("\n")) if a != b)))
            if not check:
                f.write_text(out)

    if check:
        if renames or text_changes:
            for old, new in renames.values():
                print(f"  would rename {old} -> {new}")
            for name, n in text_changes:
                print(f"  would rewrite {n} line(s) in {name}")
            sys.exit(1)
        print("  every asset name matches its contents")
        return

    for old, new in renames.values():
        (public / old).rename(public / new)
        print(f"  {old} -> {new}")
    for name, n in text_changes:
        print(f"  rewrote {n} line(s) in {name}")
    if not renames and not text_changes:
        print("  nothing to do")

    # Nothing may be left pointing at a name that is not on disk.
    missing = []
    for name in REFERRERS:
        f = public / name
        if not f.exists():
            continue
        for ref in set(re.findall(r'["\'(](/celestial-[A-Za-z0-9.\-]+\.[a-z0-9]+)', f.read_text())):
            if not (public / ref.lstrip("/")).exists():
                missing.append(f"{name} -> {ref}")
    if missing:
        sys.exit("BROKEN REFERENCES:\n  " + "\n  ".join(missing))
    print("  all references resolve")


if __name__ == "__main__":
    args = sys.argv[1:]
    main(args[0], "--check" in args)

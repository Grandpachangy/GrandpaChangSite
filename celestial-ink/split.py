#!/usr/bin/env python3
"""Split a Celestial Ink wallpaper SVG into a static backdrop and a live overlay.

The backdrop keeps everything that never moves and gets rasterised to AVIF/JPEG,
exactly as the current plates are. The overlay keeps only the layers the brief
animates, on a transparent ground, and is injected into the page over that
image. Both keep the source viewBox, so `cover` on the image and
`xMidYMid slice` on the overlay put them on the same grid.

`defs` goes into both: the overlay's `use` elements reference symbols there, and
the backdrop's filters do the same. It is 38 nodes, so duplicating it is free.

usage: split.py <source.svg> <backdrop-out.svg> <overlay-out.svg>
"""
import sys
import xml.etree.ElementTree as ET

SVG_NS = "http://www.w3.org/2000/svg"
XLINK_NS = "http://www.w3.org/1999/xlink"
ET.register_namespace("", SVG_NS)
ET.register_namespace("xlink", XLINK_NS)

# Everything that moves. The split is a clean cut through the paint order, not
# a pick-and-mix: the plate keeps the contiguous bottom run (sky, milky-way,
# starfield) and the overlay takes the contiguous top run. Anything else would
# reorder the drawing, since the overlay always paints above the plate --
# `milky-way` lifted out would end up in front of the stars it lies behind, and
# `film-grain` left behind would stop being grain over the picture.
#
# `starfield` is the one layer that has to stay below: 11,543 circles, and the
# brief rules it out of the animation anyway. `milky-way` stays with it because
# it is underneath it.
ANIMATED = [
    "sky-arcs", "sun", "compass", "planets", "constellations", "orrery",
    "wing-right", "wing-left", "figure", "falling-feathers", "sparkles",
    "film-grain",
]
# Dropped from both: provenance metadata is not needed in a render or an overlay.
DROP = ["metadata"]


def local(e):
    return e.tag.split("}")[-1] if "}" in e.tag else e.tag


def build(root, keep_ids, want_sky, out_path, preserve=None):
    svg = ET.Element(f"{{{SVG_NS}}}svg")
    for k, v in root.attrib.items():
        svg.set(k, v)
    if preserve:
        svg.set("preserveAspectRatio", preserve)

    kept = []
    for child in root:
        name = local(child)
        if name in DROP:
            continue
        if name == "defs":
            svg.append(child)
            continue
        cid = child.attrib.get("id")
        if cid == "sky":
            if want_sky:
                svg.append(child)
                kept.append("sky")
            continue
        if cid in keep_ids:
            svg.append(child)
            kept.append(cid)

    ET.ElementTree(svg).write(out_path, encoding="utf-8", xml_declaration=True)
    return kept


def main(src, backdrop_out, overlay_out):
    root = ET.parse(src).getroot()
    all_ids = [c.attrib["id"] for c in root if "id" in c.attrib and local(c) == "g"]
    static_ids = [i for i in all_ids if i not in ANIMATED]

    missing = [i for i in ANIMATED if i not in all_ids]
    if missing:
        sys.exit(f"ERROR: source is missing animated layers: {missing}")

    # The overlay paints over the plate as a whole, so the only split that
    # leaves the drawing unchanged is one where the animated layers are a
    # contiguous run at the TOP of the paint order. Check it rather than trust
    # it: a future layer added to the source between the two runs would
    # silently reorder the picture.
    tail = all_ids[len(all_ids) - len(ANIMATED):]
    if tail != ANIMATED:
        sys.exit(f"ERROR: animated layers are not the top run of the paint order.\n"
                 f"  source tail: {tail}\n  expected:    {ANIMATED}")

    b = build(root, static_ids, True, backdrop_out)
    # The overlay must be transparent, so the sky rect is deliberately left out.
    o = build(root, ANIMATED, False, overlay_out, preserve="xMidYMid slice")

    print(f"  source   {src.split('/')[-1]}  viewBox {root.attrib.get('viewBox')}")
    print(f"  backdrop {backdrop_out.split('/')[-1]}: {', '.join(b)}")
    print(f"  overlay  {overlay_out.split('/')[-1]}: {', '.join(o)}")


if __name__ == "__main__":
    main(*sys.argv[1:4])

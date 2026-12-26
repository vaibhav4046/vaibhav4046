"""Draw the profile hero: a turning globe of the five projects. Run: uv run scripts/globe.py"""
from math import cos, pi, radians, sin
from pathlib import Path

ART = Path(__file__).resolve().parents[1] / "art"
INK, BLUE, BG = "#f3f3f0", "#7ab2ff", "#0b0b0b"
TILT = radians(18)
NODES = [("APEX", 28, 0), ("CLAIMSCOPE", -18, 72), ("REQKEEPER", 38, 144), ("POLIRA", -28, 216), ("STAY", 10, 288)]
SECONDS, FRAMES = 40, 72


def vector(lat, lon):
    return (cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon))


def project(v, yaw, radius):
    """Turn about the vertical axis, tilt toward the viewer, drop depth onto the screen."""
    x, y, z = v
    x, z = x * cos(yaw) + z * sin(yaw), z * cos(yaw) - x * sin(yaw)
    y, z = y * cos(TILT) - z * sin(TILT), y * sin(TILT) + z * cos(TILT)
    return radius * x, -radius * y, z


def path(points, yaw, radius):
    return "M" + " ".join(f"{x:.0f},{y:.0f}" for x, y, _ in (project(v, yaw, radius) for v in points))


def arc(a, b, steps=18):
    angle = __import__("math").acos(max(-1, min(1, sum(i * j for i, j in zip(a, b)))))
    out = []
    for s in range(steps + 1):
        t = s / steps
        p, q = sin((1 - t) * angle) / sin(angle), sin(t * angle) / sin(angle)
        lift = 1 + 0.12 * sin(pi * t)
        out.append(tuple((a[k] * p + b[k] * q) * lift for k in range(3)))
    return out


def animate(attribute, values, dur, begin=0.0):
    return f'<animate attributeName="{attribute}" dur="{dur}s" begin="{begin:.2f}s" repeatCount="indefinite" values="{";".join(values)}"/>'


def globe(width, height, radius, moving):
    cx, cy = width / 2, height / 2
    out = []
    for lat in (-45, 0, 45):
        r = radius * cos(radians(lat))
        out.append(f'<ellipse cy="{-radius * sin(radians(lat)) * cos(TILT):.0f}" rx="{r:.0f}" ry="{r * sin(TILT):.0f}"/>')
    ring = [vector(radians(a), 0) if a <= 90 or a >= 270 else vector(radians(180 - a), pi) for a in range(0, 361, 12)]
    half = 36  # a meridian circle repeats every half turn
    frames = [path(ring, pi * k / half, radius) for k in range(half + 1)]
    for j in range(6):
        d = path(ring, pi * j / 6, radius)
        inner = animate("d", frames, SECONDS / 2, -j * SECONDS / 12) if moving else ""
        out.append(f'<path d="{d}">{inner}</path>')
    lines = [f'<g fill="none" stroke="{INK}" stroke-opacity=".2" stroke-width="1.5">{"".join(out)}</g>']

    vectors = [vector(radians(lat), radians(lon)) for _, lat, lon in NODES]
    yaws = [0.3 + 2 * pi * k / FRAMES for k in range(FRAMES + 1)]
    for i in range(len(vectors)):
        points = arc(vectors[i], vectors[(i + 2) % len(vectors)])
        inner = animate("d", [path(points, y, radius) for y in yaws], SECONDS) if moving else ""
        lines.append(f'<path d="{path(points, yaws[0], radius)}" fill="none" stroke="{BLUE}" stroke-opacity=".55" stroke-width="2.5">{inner}</path>')

    for (name, _, _), v in zip(NODES, vectors):
        seen = [project(v, y, radius) for y in yaws]
        x, y, z = seen[0]
        w = len(name) * 15 + 28
        anim = ""
        if moving:
            anim = (f'<animateTransform attributeName="transform" type="translate" dur="{SECONDS}s" repeatCount="indefinite" values="'
                    + ";".join(f"{px:.0f},{py:.0f}" for px, py, _ in seen) + '"/>'
                    + animate("opacity", ["1" if pz >= 0 else ".35" for _, _, pz in seen], SECONDS))
        lines.append(
            f'<g transform="translate({x:.0f},{y:.0f})" opacity="{1 if z >= 0 else 0.35}">{anim}'
            f'<circle r="9" fill="{BLUE}"/><circle r="15" fill="none" stroke="{INK}" stroke-width="2"/>'
            f'<rect x="{-w / 2:.0f}" y="24" width="{w}" height="38" fill="{BG}" stroke="{INK}" stroke-width="2"/>'
            f'<text y="50" text-anchor="middle" fill="{INK}">{name}</text></g>')

    label = "Vaibhav Lalwani, AI engineer. A turning globe with five projects: Apex, ClaimScope, ReqKeeper, Polira and Stay."
    title = f'<text x="56" y="84" fill="{BLUE}" style="font-size:30px">Vaibhav Lalwani &#183; AI engineer</text>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}" role="img" aria-label="{label}">'
            f'<title>{label}</title><style>text{{font:700 22px ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:1px}}</style>'
            f'<rect x="22" y="22" width="{width - 32}" height="{height - 32}" fill="{BLUE}"/>'
            f'<rect x="8" y="8" width="{width - 32}" height="{height - 32}" fill="{BG}" stroke="#ffffff" stroke-width="3"/>'
            f'{title}<g transform="translate({cx:.0f},{cy + 24:.0f})">{"".join(lines)}</g></svg>\n')


(ART / "globe.svg").write_text(globe(1600, 800, 300, True), encoding="utf-8")
(ART / "globe-narrow.svg").write_text(globe(800, 860, 300, True), encoding="utf-8")
(ART / "globe-still.svg").write_text(globe(1600, 800, 300, False), encoding="utf-8")

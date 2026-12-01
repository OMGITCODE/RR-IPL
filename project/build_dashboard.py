"""Build a single-file offline dashboard from the results and bundled interface."""
import argparse
import base64
import json
import re
from pathlib import Path

from dashboard_data import prepare


ROOT = Path(__file__).resolve().parent
PLACEHOLDER = "__DASHBOARD_DATA__"


def dashboard_data(folder):
    # Includes scouting timelines, match context, roles, pressure types and RR roster.
    return prepare(folder, all_matches=True)


def bundle_script(assets):
    """Keep each UI module's local names scoped when embedding it in one script."""
    blocks = ["const data=JSON.parse(document.getElementById('dataset').textContent);"]
    for filename in ("players.js", "research.js"):
        source = (assets / filename).read_text(encoding="utf-8")
        names = re.findall(r"^export function (\w+)\(", source, flags=re.MULTILINE)
        if not names or re.search(r"^import\s", source, flags=re.MULTILINE):
            raise ValueError(f"Review offline bundling for {filename}.")
        source = re.sub(r"^export function ", "function ", source, flags=re.MULTILINE)
        exports = ",".join(names)
        blocks.append(f"const {{{exports}}}=(()=>{{\n{source}\nreturn {{{exports}}};\n}})();")
    app = (assets / "app.js").read_text(encoding="utf-8")
    expected = {
        "import data from './data.js';",
        "import {renderPlayers,renderCompare} from './players.js';",
        "import {renderResearch} from './research.js';",
    }
    imports = set(re.findall(r"^import .*;$", app, flags=re.MULTILINE))
    if imports != expected:
        raise ValueError("The app imports changed. Update offline bundling before exporting.")
    for filename, mime in (("journey.mp4", "video/mp4"), ("journey-poster.jpg", "image/jpeg")):
        encoded = base64.b64encode((assets / filename).read_bytes()).decode("ascii")
        app = app.replace(f"'./{filename}'", f"'data:{mime};base64,{encoded}'")
    blocks.append(re.sub(r"^import .*;\n", "", app, flags=re.MULTILINE))
    return "\n".join(blocks).replace("</script", "<\\/script")


def render_dashboard(template, data, assets=ROOT / "dashboard"):
    if template.count(PLACEHOLDER) != 1:
        raise ValueError(f"Expected one {PLACEHOLDER} placeholder in the dashboard template.")
    payload = json.dumps(data, ensure_ascii=True, allow_nan=False, separators=(",", ":"))
    payload = payload.replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")
    html = template.replace(PLACEHOLDER, payload)
    for name in ("site.css", "players.css", "research.css"):
        tag = f'<link rel="stylesheet" href="./{name}">'
        if tag not in html:
            raise ValueError(f"Missing stylesheet in template: {name}")
        html = html.replace(tag, "<style>" + (assets / name).read_text(encoding="utf-8") + "</style>")
    script_tag = '<script type="module" src="./app.js"></script>'
    if script_tag not in html:
        raise ValueError("Missing app script in template.")
    html = html.replace(script_tag, '<script type="module">\n' + bundle_script(assets) + '\n</script>')
    mark = base64.b64encode((assets / "mark.svg").read_bytes()).decode("ascii")
    return html.replace("./mark.svg", "data:image/svg+xml;base64," + mark)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--template", type=Path, default=ROOT / "dashboard.template.html")
    parser.add_argument("--results", type=Path, default=ROOT / "results")
    parser.add_argument("--output", type=Path, default=ROOT / "SupeRR_Dashboard.html")
    args = parser.parse_args()
    html = render_dashboard(args.template.read_text(encoding="utf-8"), dashboard_data(args.results))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(html, encoding="utf-8")
    print(f"Dashboard saved to {args.output}")


if __name__ == "__main__":
    main()

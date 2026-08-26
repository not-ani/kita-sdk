import argparse
import json
from pathlib import Path

from app.main import app


def render_openapi() -> str:
    return json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="Export the deterministic golden contract")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).parent.parent / "contracts" / "golden.openapi.json",
    )
    parser.add_argument("--check", action="store_true")
    arguments = parser.parse_args()
    rendered = render_openapi()

    if arguments.check:
        if not arguments.output.exists() or arguments.output.read_text() != rendered:
            parser.error(f"OpenAPI snapshot is stale: {arguments.output}")
        return 0

    arguments.output.parent.mkdir(parents=True, exist_ok=True)
    arguments.output.write_text(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

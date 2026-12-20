"""Regenerate print files through the same model and exporter as the viewer."""
import subprocess
from pathlib import Path

if __name__ == "__main__":
    subprocess.run(["node", "scripts/generate.js"], cwd=Path(__file__).resolve().parents[1], check=True)

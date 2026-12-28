"""Compare all static, keyframe, history and reopened renders in the F3 fixture."""
import sys
from pathlib import Path

from PIL import Image


def verify(folder: Path) -> None:
    groups = (
        ("before", "static-undo"),
        ("static", "static-redo", "first-key", "insert-undo", "static-reopened", "first-reopened"),
        ("second-key", "insert-redo", "edit-undo"),
        ("edited-key", "edit-redo", "edited-reopened"),
    )
    for effect in ("curves", "levels", "hue"):
        renders = {}
        samples = {}
        for group in groups:
            for stage in group:
                with Image.open(folder / f"{effect}-{stage}.png") as image:
                    assert image.size == (96, 64) and image.mode == "RGBA", (effect, stage)
                    renders[stage] = image.tobytes()
                    samples[stage] = image.getpixel((48, 32))
                assert renders[stage] == renders[group[0]], (effect, stage, group[0])
        states = tuple(group[0] for group in groups)
        assert len({renders[stage] for stage in states}) == len(states), effect
        print(f"{effect}: {len(renders)} RGBA renders, " +
              ", ".join(f"{stage}={samples[stage]}" for stage in states))


if __name__ == "__main__":
    verify(Path(sys.argv[1]))

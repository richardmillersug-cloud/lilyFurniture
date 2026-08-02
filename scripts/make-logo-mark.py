"""
Derive the illustration-only brand mark from the full Lilly logo.

The cut point is found from the first fully transparent horizontal run below
the artwork, so the sofa / TV stand are never sliced mid-shape.
"""

import numpy as np
from PIL import Image

FULL = r"s:\lilyFurniture\public\brand\lilly-logo.png"
OUT_MARK = r"s:\lilyFurniture\public\brand\lilly-logo-mark.png"

# Artwork occupies the upper part of the logo; the wordmark sits below it.
# Only look for the split inside this band to avoid picking gaps between
# the individual lines of type.
SEARCH_FROM = 0.35
SEARCH_TO = 0.80


def blank_runs(opaque_per_row: np.ndarray) -> list[tuple[int, int]]:
    runs: list[tuple[int, int]] = []
    start: int | None = None
    for y, count in enumerate(opaque_per_row):
        if count == 0:
            if start is None:
                start = y
        elif start is not None:
            runs.append((start, y - 1))
            start = None
    if start is not None:
        runs.append((start, len(opaque_per_row) - 1))
    return runs


def main() -> None:
    img = Image.open(FULL).convert("RGBA")
    arr = np.array(img)
    h, w = arr.shape[:2]

    per_row = (arr[:, :, 3] > 10).sum(axis=1)
    lo, hi = int(h * SEARCH_FROM), int(h * SEARCH_TO)

    split = next(
        (
            (start + end) // 2
            for start, end in blank_runs(per_row)
            if lo <= start <= hi
        ),
        None,
    )
    if split is None:
        raise SystemExit("Could not find a blank gap between artwork and wordmark")

    mark = arr[:split]

    # Trim fully transparent margins around the artwork.
    ys, xs = np.where(mark[:, :, 3] > 10)
    pad = 6
    y0, y1 = max(0, int(ys.min()) - pad), min(mark.shape[0], int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
    mark = mark[y0:y1, x0:x1]

    Image.fromarray(mark, "RGBA").save(OUT_MARK, "PNG", optimize=True)
    print(f"split_row={split} mark={mark.shape[1]}x{mark.shape[0]} (full {w}x{h})")


if __name__ == "__main__":
    main()

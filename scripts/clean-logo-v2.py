"""
Stronger Lilly logo cleanup:
- strip black fringe / speckles in the text band
- export illustration-only mark for login hero
"""

from collections import deque

import numpy as np
from PIL import Image, ImageFilter

SRC = r"s:\lilyFurniture\public\brand\lilly-logo.png"
OUT = r"s:\lilyFurniture\public\brand\lilly-logo.png"
OUT_FULL = r"s:\lilyFurniture\public\brand\lilly-logo-full.png"
OUT_MARK = r"s:\lilyFurniture\public\brand\lilly-logo-mark.png"


def flood_clear(arr: np.ndarray, mx_thresh: int = 30, chroma_thresh: int = 16) -> np.ndarray:
    h, w = arr.shape[:2]
    rgb = arr[:, :, :3].astype(np.int16)
    alpha = arr[:, :, 3]
    mx = rgb.max(axis=2)
    chroma = mx - rgb.min(axis=2)
    is_bg = (mx <= mx_thresh) & (chroma <= chroma_thresh) & (alpha > 0)
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def try_enq(y: int, x: int) -> None:
        if y < 0 or x < 0 or y >= h or x >= w:
            return
        if visited[y, x] or not is_bg[y, x]:
            return
        visited[y, x] = True
        q.append((y, x))

    for x in range(w):
        try_enq(0, x)
        try_enq(h - 1, x)
    for y in range(h):
        try_enq(y, 0)
        try_enq(y, w - 1)
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            try_enq(y + dy, x + dx)

    arr = arr.copy()
    arr[visited, 3] = 0
    return arr


def is_warm_brown(r: int, g: int, b: int) -> bool:
    return r >= g + 6 and r >= b + 8 and r >= 38


def main() -> None:
    arr = np.array(Image.open(SRC).convert("RGBA"))
    arr = flood_clear(arr)

    h, w = arr.shape[:2]
    text_y0 = int(h * 0.545)

    # Pass A: clear non-brown dark noise in text band
    cleared = 0
    inpainted = 0
    for _pass in range(3):
        rgb = arr[:, :, :3].astype(np.int16)
        alpha = arr[:, :, 3]
        mx = rgb.max(axis=2)
        chroma = mx - rgb.min(axis=2)
        for y in range(text_y0, h):
            for x in range(w):
                if alpha[y, x] < 10:
                    continue
                r, g, b = int(rgb[y, x, 0]), int(rgb[y, x, 1]), int(rgb[y, x, 2])
                warm = is_warm_brown(r, g, b)
                dark_noise = mx[y, x] <= 58 and chroma[y, x] <= 30 and not warm
                very_black = mx[y, x] <= 28
                if not (dark_noise or very_black):
                    # dark warm fringe next to transparency → clear halo
                    if warm and mx[y, x] <= 48:
                        neigh_t = 0
                        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                            ny, nx = y + dy, x + dx
                            if 0 <= ny < h and 0 <= nx < w and arr[ny, nx, 3] < 10:
                                neigh_t += 1
                        if neigh_t >= 2:
                            arr[y, x, 3] = 0
                            cleared += 1
                    continue

                # gather neighbors
                browns = []
                trans = 0
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        ny, nx = y + dy, x + dx
                        if not (0 <= ny < h and 0 <= nx < w):
                            continue
                        if arr[ny, nx, 3] < 10:
                            trans += 1
                            continue
                        rr, gg, bb = (
                            int(arr[ny, nx, 0]),
                            int(arr[ny, nx, 1]),
                            int(arr[ny, nx, 2]),
                        )
                        if is_warm_brown(rr, gg, bb) and max(rr, gg, bb) >= 50:
                            browns.append((rr, gg, bb))

                if len(browns) >= 4 and trans < 12:
                    med = np.median(np.array(browns), axis=0).astype(np.uint8)
                    # pull toward solid letter color (avoid muddy dark)
                    target = np.clip(med * 1.05, 0, 255).astype(np.uint8)
                    arr[y, x, 0:3] = target
                    arr[y, x, 3] = 255
                    inpainted += 1
                else:
                    arr[y, x, 3] = 0
                    cleared += 1

    # Pass B: one more edge halo strip in text band
    rgb = arr[:, :, :3].astype(np.int16)
    alpha = arr[:, :, 3]
    mx = rgb.max(axis=2)
    for y in range(text_y0, h):
        for x in range(w):
            if alpha[y, x] < 10:
                continue
            if mx[y, x] > 70:
                continue
            neigh_t = sum(
                1
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1))
                if 0 <= y + dy < h
                and 0 <= x + dx < w
                and arr[y + dy, x + dx, 3] < 10
            )
            r, g, b = int(arr[y, x, 0]), int(arr[y, x, 1]), int(arr[y, x, 2])
            if neigh_t >= 3 and (mx[y, x] <= 55 or not is_warm_brown(r, g, b)):
                arr[y, x, 3] = 0
                cleared += 1

    # Crop full logo
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 10)
    pad = 8
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(h, int(ys.max()) + pad + 1)
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(w, int(xs.max()) + pad + 1)
    full = arr[y0:y1, x0:x1]

    out = Image.fromarray(full, "RGBA")
    sharpened = out.convert("RGB").filter(
        ImageFilter.UnsharpMask(radius=1.0, percent=110, threshold=2)
    )
    rgba = np.array(out)
    rgba[:, :, 0:3] = np.array(sharpened)
    rgba[rgba[:, :, 3] < 10, 0:3] = 0
    out = Image.fromarray(rgba, "RGBA")
    out.save(OUT, "PNG", optimize=True)
    out.save(OUT_FULL, "PNG", optimize=True)

    # Illustration-only mark (above text band, relative to cropped full)
    full_a = np.array(out)
    fh = full_a.shape[0]
    mark_cut = int(fh * 0.56)
    # trim empty rows at bottom of mark
    mark = full_a[:mark_cut]
    my, mx_ = np.where(mark[:, :, 3] > 10)
    if len(my):
        mark = mark[: int(my.max()) + 6]
    Image.fromarray(mark, "RGBA").save(OUT_MARK, "PNG", optimize=True)

    # stats text region of full
    fa = np.array(out)
    th = int(fa.shape[0] * 0.55)
    band = fa[th:]
    op = band[:, :, 3] > 10
    rgb = band[:, :, :3][op]
    black = int(((rgb.max(1) <= 40) & ((rgb.max(1) - rgb.min(1)) <= 20)).sum()) if len(rgb) else 0
    print(f"cleared~={cleared} inpainted~={inpainted}")
    print(f"full={out.size} mark={mark.shape[1]}x{mark.shape[0]} text_blackish={black}")


if __name__ == "__main__":
    main()

"""Remove leftover black speckles from the Lilly logo, especially in lettering."""

from collections import deque

import numpy as np
from PIL import Image, ImageFilter

SRC = r"s:\lilyFurniture\public\brand\lilly-logo.png"
OUT = r"s:\lilyFurniture\public\brand\lilly-logo.png"
OUT_FULL = r"s:\lilyFurniture\public\brand\lilly-logo-full.png"


def main() -> None:
    img = Image.open(SRC).convert("RGBA")
    arr = np.array(img)
    h, w = arr.shape[:2]
    rgb = arr[:, :, :3].astype(np.int16)
    alpha = arr[:, :, 3]
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    chroma = mx - mn

    # 1) Flood-fill background from edges
    is_bg = (mx <= 28) & (chroma <= 14) & (alpha > 0)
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

    clear = visited.copy()
    yy, xx = np.where(clear)
    fringe = np.zeros((h, w), dtype=bool)
    for y, x in zip(yy.tolist(), xx.tolist()):
        for dy, dx in (
            (0, 1),
            (0, -1),
            (1, 0),
            (-1, 0),
            (1, 1),
            (1, -1),
            (-1, 1),
            (-1, -1),
        ):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not clear[ny, nx]:
                if mx[ny, nx] <= 42 and chroma[ny, nx] <= 16:
                    fringe[ny, nx] = True
    clear |= fringe
    arr[clear, 3] = 0

    # Refresh
    alpha = arr[:, :, 3]
    rgb = arr[:, :, :3].astype(np.int16)
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    chroma = mx - mn
    opaque = alpha > 10

    text_y0 = int(h * 0.52)
    text_band = np.zeros((h, w), dtype=bool)
    text_band[text_y0:, :] = True

    is_blackish = opaque & (mx <= 48) & (chroma <= 20)
    is_brown = (
        opaque
        & (rgb[:, :, 0] > rgb[:, :, 1] + 6)
        & (rgb[:, :, 0] > rgb[:, :, 2] + 10)
        & (rgb[:, :, 0] >= 40)
    )

    ys, xs = np.where(is_blackish & text_band)
    inpainted = 0
    cleared_specks = 0
    for y, x in zip(ys.tolist(), xs.tolist()):
        y0, y1 = max(0, y - 2), min(h, y + 3)
        x0, x1 = max(0, x - 2), min(w, x + 3)
        patch_a = alpha[y0:y1, x0:x1]
        patch_rgb = rgb[y0:y1, x0:x1]
        patch_brown = is_brown[y0:y1, x0:x1]
        patch_trans = patch_a < 10
        n_brown = int(patch_brown.sum())
        n_trans = int(patch_trans.sum())
        n = patch_a.size
        if n_brown >= 3:
            br = patch_rgb[patch_brown]
            med = np.median(br, axis=0).astype(np.uint8)
            arr[y, x, 0:3] = med
            arr[y, x, 3] = 255
            inpainted += 1
        elif n_trans >= n // 2:
            arr[y, x, 3] = 0
            cleared_specks += 1
        elif mx[y, x] <= 30 and chroma[y, x] <= 12:
            arr[y, x, 3] = 0
            cleared_specks += 1

    # Tiny dark noise in illustration zone
    alpha = arr[:, :, 3]
    rgb = arr[:, :, :3].astype(np.int16)
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    chroma = mx - mn
    opaque = alpha > 10
    is_dark2 = opaque & (mx <= 32) & (chroma <= 14) & (~text_band)

    visited2 = np.zeros((h, w), dtype=bool)
    tiny_cleared = 0
    for y in range(h):
        for x in range(w):
            if not is_dark2[y, x] or visited2[y, x]:
                continue
            comp: list[tuple[int, int]] = []
            dq: deque[tuple[int, int]] = deque([(y, x)])
            visited2[y, x] = True
            while dq:
                cy, cx = dq.popleft()
                comp.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if (
                        0 <= ny < h
                        and 0 <= nx < w
                        and not visited2[ny, nx]
                        and is_dark2[ny, nx]
                    ):
                        visited2[ny, nx] = True
                        dq.append((ny, nx))
            if len(comp) <= 40:
                for cy, cx in comp:
                    arr[cy, cx, 3] = 0
                    tiny_cleared += 1

    # Soften muddy near-black edges against transparency
    alpha = arr[:, :, 3]
    rgb = arr[:, :, :3].astype(np.int16)
    mx = rgb.max(axis=2)
    chroma = mx - rgb.min(axis=2)
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if alpha[y, x] < 10:
                continue
            if mx[y, x] > 55 or chroma[y, x] > 22:
                continue
            neigh_trans = sum(
                1
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))
                if alpha[y + dy, x + dx] < 10
            )
            if neigh_trans >= 2 and mx[y, x] <= 50:
                if mx[y, x] <= 38:
                    arr[y, x, 3] = 0
                else:
                    arr[y, x, 3] = min(int(alpha[y, x]), 140)

    # Crop
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 10)
    if len(xs) == 0:
        raise SystemExit("No opaque pixels left")
    pad = 8
    y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
    cropped = arr[y0:y1, x0:x1]

    out = Image.fromarray(cropped, "RGBA")
    rgb_img = out.convert("RGB").filter(
        ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=3)
    )
    rgba = np.array(out)
    rgba[:, :, 0:3] = np.array(rgb_img)
    rgba[rgba[:, :, 3] < 10, 0:3] = 0
    out = Image.fromarray(rgba, "RGBA")

    out.save(OUT, "PNG", optimize=True)
    out.save(OUT_FULL, "PNG", optimize=True)

    a = np.array(out)
    r = a[:, :, 0:3].astype(np.int16)
    mxx = r.max(axis=2)
    ch = mxx - r.min(axis=2)
    op = a[:, :, 3] > 10
    black_left = int((op & (mxx <= 40) & (ch <= 18)).sum())
    print(
        f"inpainted={inpainted} cleared_specks={cleared_specks} "
        f"tiny_cleared={tiny_cleared}"
    )
    print(
        f"size={out.size} blackish_left={black_left} "
        f"opaque={int(op.sum())} cornerA={int(a[0, 0, 3])}"
    )


if __name__ == "__main__":
    main()

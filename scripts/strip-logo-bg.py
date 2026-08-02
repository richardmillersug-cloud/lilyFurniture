from collections import deque

import numpy as np
from PIL import Image

src = r"s:\lilyFurniture\public\brand\lilly-logo.png"
img = Image.open(src).convert("RGBA")
arr = np.array(img)
h, w = arr.shape[:2]
rgb = arr[:, :, :3].astype(np.int16)
mx = rgb.max(axis=2)
mn = rgb.min(axis=2)
# Background: very dark, low chroma (not orange/brown)
is_bg = (mx <= 22) & ((mx - mn) <= 10)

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
    try_enq(y + 1, x)
    try_enq(y - 1, x)
    try_enq(y, x + 1)
    try_enq(y, x - 1)

cleared = visited.copy()
fringe = np.zeros((h, w), dtype=bool)
yy, xx = np.where(cleared)
for y, x in zip(yy.tolist(), xx.tolist()):
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < h and 0 <= nx < w and not cleared[ny, nx]:
            if mx[ny, nx] <= 35 and (mx[ny, nx] - mn[ny, nx]) <= 14:
                fringe[ny, nx] = True

arr[cleared | fringe, 3] = 0

alpha = arr[:, :, 3]
ys, xs = np.where(alpha > 10)
if len(xs) == 0:
    raise SystemExit("No opaque pixels left")
pad = 6
y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
cropped = arr[y0:y1, x0:x1]
out = Image.fromarray(cropped, "RGBA")
out_path = r"s:\lilyFurniture\public\brand\lilly-logo.png"
out.save(out_path, "PNG")
out.save(r"s:\lilyFurniture\public\brand\lilly-logo-full.png", "PNG")
print(
    f"cleared={int(cleared.sum())} fringe={int(fringe.sum())} "
    f"size={out.size} cornerA={int(cropped[0, 0, 3])} "
    f"contentA={int((cropped[:, :, 3] > 10).sum())} bounds=({x0},{y0})-({x1},{y1})"
)

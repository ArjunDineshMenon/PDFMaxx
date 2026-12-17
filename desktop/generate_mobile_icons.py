import math
import os
from PIL import Image, ImageDraw

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS_DIR = os.path.join(ROOT_DIR, 'public', 'icons')
DESKTOP_DIR = os.path.join(ROOT_DIR, 'desktop')
os.makedirs(ICONS_DIR, exist_ok=True)


def _lerp_color(c1, c2, t):
    return tuple(int(round(c1[i] + (c2[i] - c1[i]) * t)) for i in range(3))


def _create_diagonal_gradient(size):
    """Create Tailwind `bg-gradient-to-br from-rose-500 via-red-500 to-orange-500`."""
    c_start = (244, 63, 94)   # #F43F5E (rose-500)
    c_mid = (239, 68, 68)     # #EF4444 (red-500)
    c_end = (249, 115, 22)    # #F97316 (orange-500)

    # Build a 1D diagonal strip and stretch/rotate or compute rows efficiently
    grad = Image.new('RGBA', (size, size))
    px = grad.load()
    denom = max(1, 2 * (size - 1))
    for y in range(size):
        for x in range(size):
            t = (x + y) / denom
            if t < 0.5:
                rgb = _lerp_color(c_start, c_mid, t * 2.0)
            else:
                rgb = _lerp_color(c_mid, c_end, (t - 0.5) * 2.0)
            px[x, y] = (*rgb, 255)
    return grad


def _draw_round_polyline(draw, pts, width, fill=(255, 255, 255, 255)):
    """Draw a polyline with round joins and round caps."""
    r = width / 2.0
    for i in range(len(pts) - 1):
        draw.line([pts[i], pts[i + 1]], fill=fill, width=width)
    for x, y in pts:
        draw.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def _arc_points(cx, cy, radius, start_deg, end_deg, steps=16):
    pts = []
    for i in range(steps + 1):
        ang = math.radians(start_deg + (end_deg - start_deg) * (i / steps))
        pts.append((cx + radius * math.cos(ang), cy + radius * math.sin(ang)))
    return pts


def generate_brand_icon(size):
    """Render the exact PDFMaxx header logo (rounded-xl gradient + white document outline)."""
    # Supersample 2x for crisp anti-aliased edges and smooth stroke caps
    ss = max(256, size * 2)
    grad = _create_diagonal_gradient(ss)

    mask = Image.new('L', (ss, ss), 0)
    mask_draw = ImageDraw.Draw(mask)
    corner_r = int(round(ss * 0.28))
    mask_draw.rounded_rectangle([0, 0, ss - 1, ss - 1], radius=corner_r, fill=255)

    img = Image.new('RGBA', (ss, ss), (0, 0, 0, 0))
    img.paste(grad, (0, 0), mask)

    draw = ImageDraw.Draw(img)

    # Header SVG uses `w-6 h-6` inside `w-10 h-10` (60% scale) with strokeWidth="2.2" on viewBox 0..24
    svg_scale = (ss * 0.60) / 24.0
    offset = ss * 0.20

    def pt(vx, vy):
        return (offset + vx * svg_scale, offset + vy * svg_scale)

    stroke_w = max(2, int(round(2.2 * svg_scale)))

    # Document outline path from Header.tsx:
    # M17 21 H7 a2 2 0 01-2-2 V5 a2 2 0 012-2 h5.586 a1 1 0 01.707.293 l5.414 5.414 a1 1 0 01.293.707 V19 a2 2 0 01-2 2z
    outline_pts = []
    # Bottom-left corner arc (center 7, 19, r=2, 90deg -> 180deg)
    outline_pts.extend([pt(x, y) for x, y in _arc_points(7, 19, 2, 90, 180, 12)])
    # Top-left corner arc (center 7, 5, r=2, 180deg -> 270deg)
    outline_pts.extend([pt(x, y) for x, y in _arc_points(7, 5, 2, 180, 270, 12)])
    # Chamfered top-right fold
    outline_pts.append(pt(12.586, 3))
    outline_pts.append(pt(13.293, 3.293))
    outline_pts.append(pt(18.707, 8.707))
    outline_pts.append(pt(19, 9.414))
    # Bottom-right corner arc (center 17, 19, r=2, 0deg -> 90deg)
    outline_pts.extend([pt(x, y) for x, y in _arc_points(17, 19, 2, 0, 90, 12)])
    outline_pts.append(pt(7, 21))

    _draw_round_polyline(draw, outline_pts, stroke_w)

    # Two inner horizontal text lines: M9 12h6 and M9 16h6
    _draw_round_polyline(draw, [pt(9, 12), pt(15, 12)], stroke_w)
    _draw_round_polyline(draw, [pt(9, 16), pt(15, 16)], stroke_w)

    return img.resize((size, size), Image.Resampling.LANCZOS)


if __name__ == '__main__':
    img512 = generate_brand_icon(512)
    img512.save(os.path.join(ICONS_DIR, 'icon-512.png'), 'PNG')

    img192 = img512.resize((192, 192), Image.Resampling.LANCZOS)
    img192.save(os.path.join(ICONS_DIR, 'icon-192.png'), 'PNG')

    img256 = img512.resize((256, 256), Image.Resampling.LANCZOS)
    img256.save(os.path.join(DESKTOP_DIR, 'pdfmaxx_icon_preview.png'), 'PNG')

    img256.save(
        os.path.join(DESKTOP_DIR, 'pdfmaxx.ico'),
        format='ICO',
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print('Generated PDFMaxx brand icons (512px, 192px, preview, and .ico) matching Header logo.')

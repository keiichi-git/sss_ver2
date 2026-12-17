#!/usr/bin/env python3
"""
GCP Vertex AI (google-genai) を使ったゲームアセット一括生成・自動切り出しスクリプト。

特徴:
- 2x2 グリッド (4体まとめ生成 / 2K) によりトークン消費を 1/4 に節約しつつ画風を統一
- 単体生成モード (背景 bg-road.webp 720x1280 や単体リテイク用) にも対応
- 白背景の自動フラッドフィル透過、隣接セルからのはみ出し片除去、センターフィット＆WebP変換
- Antigravity の Google Cloud プラグイントークン環境 & ローカル ADC の両方に自動対応

使い方:
  # 全バッチ実行
  python3 scripts/generate_assets.py scripts/presets/prehistoric.json

  # 特定のバッチのみ実行
  python3 scripts/generate_assets.py scripts/presets/prehistoric.json batch1_boss_atk_guard

  # 生成済みシート画像から再切り出しのみ (API課金なし)
  python3 scripts/generate_assets.py scripts/presets/prehistoric.json --reslice --sheet-dir /tmp/sheets
"""

from __future__ import annotations

import argparse
import io
import json
import os
import sys
from collections import deque
from pathlib import Path
from typing import Any

from PIL import Image
from google import genai
from google.genai import types
from google.oauth2.credentials import Credentials

DEFAULT_PROJECT_ID = os.environ.get("GCP_PROJECT_ID", "")
DEFAULT_LOCATION = os.environ.get("GCP_LOCATION", "global")
DEFAULT_MODEL = os.environ.get("GEN_MODEL", "gemini-3.1-flash-image")
ANTIGRAVITY_TOKEN_PATH = "/opt/antigravity/tokens/google-cloud-agy-remote-beta/access_token"
REPO_ROOT = Path(__file__).resolve().parent.parent

COMMON_GRID_RULES = (
    "Create a single 2x2 grid sprite sheet (2 columns, 2 rows, 4 equal square quadrants) "
    "on a pure solid flat white background (#FFFFFF). "
    "NO grid lines, NO borders, NO frames, NO dividing lines, NO text, NO labels, NO drop shadows on the floor. "
    "Each of the 4 characters/objects must be completely centered inside its own quadrant with generous pure white "
    "padding around it so nothing touches the quadrant edges or overlaps another quadrant. "
    "Art style MUST strictly match the reference images: cute chibi game illustration with bold clean dark-brown "
    "outlines, vibrant cel-shaded cartoon coloring, polished 2D mobile RPG game asset look."
)


def get_client(project_id: str, location: str) -> genai.Client:
    """Antigravity リモートトークンまたはローカル ADC で Vertex AI クライアントを初期化。"""
    if not project_id:
        raise ValueError("GCP プロジェクト ID が未指定です。環境変数 GCP_PROJECT_ID または --project を指定してください。")
    token_file = os.environ.get("CLOUDSDK_AUTH_ACCESS_TOKEN_FILE")
    if not token_file and Path(ANTIGRAVITY_TOKEN_PATH).is_file():
        token_file = ANTIGRAVITY_TOKEN_PATH

    if token_file and Path(token_file).is_file():
        token = Path(token_file).read_text(encoding="utf-8").strip()
        if token:
            creds = Credentials(token=token)
            return genai.Client(
                vertexai=True,
                project=project_id,
                location=location,
                credentials=creds,
            )

    # フォールバック: gcloud auth application-default login 等の通常 ADC
    return genai.Client(vertexai=True, project=project_id, location=location)


def remove_white_bg_floodfill(
    img: Image.Image, threshold: int = 240, soft_range: int = 20
) -> Image.Image:
    """外周からの BFS フラッドフィルで白背景を透過（キャラ内部の白色は保持）。"""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    def is_bg(r: int, g: int, b: int, a: int) -> bool:
        if a < 10:
            return True
        return r >= threshold and g >= threshold and b >= threshold

    for x in range(w):
        for y in (0, h - 1):
            if not visited[y][x] and is_bg(*px[x, y]):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x] and is_bg(*px[x, y]):
                visited[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_bg(*px[nx, ny]):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # 境界フリンジのソフト化
    low = threshold - soft_range
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r >= low and g >= low and b >= low:
                if (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                ):
                    brightness = min(r, g, b)
                    new_a = int(a * max(0.0, (threshold - brightness) / max(1, soft_range)))
                    px[x, y] = (r, g, b, new_a)

    return rgba


def remove_edge_stray_fragments(rgba: Image.Image, max_area_ratio: float = 0.03) -> Image.Image:
    """セル境界に接する小さな孤立片（隣セルからのはみ出し）を除去。"""
    w, h = rgba.size
    px = rgba.load()
    visited = [[False] * w for _ in range(h)]
    max_pixels = int(w * h * max_area_ratio)

    for y in range(h):
        for x in range(w):
            if visited[y][x] or px[x, y][3] == 0:
                continue
            comp: list[tuple[int, int]] = []
            touches_border = False
            q: deque[tuple[int, int]] = deque([(x, y)])
            visited[y][x] = True
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                if cx == 0 or cy == 0 or cx == w - 1 or cy == h - 1:
                    touches_border = True
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and px[nx, ny][3] > 0:
                        visited[ny][nx] = True
                        q.append((nx, ny))
            if touches_border and len(comp) <= max_pixels:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)
    return rgba


def crop_and_fit(
    cell: Image.Image, target_size: tuple[int, int], padding_ratio: float = 0.04
) -> Image.Image:
    """余白をトリミングしてアスペクト比維持で中央配置。"""
    bbox = cell.getbbox()
    if not bbox:
        return Image.new("RGBA", target_size, (0, 0, 0, 0))
    cropped = cell.crop(bbox)
    cw, ch = cropped.size
    tw, th = target_size
    max_w = int(tw * (1 - 2 * padding_ratio))
    max_h = int(th * (1 - 2 * padding_ratio))
    scale = min(max_w / cw, max_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", target_size, (0, 0, 0, 0))
    canvas.paste(resized, ((tw - nw) // 2, (th - nh) // 2), resized)
    return canvas


def build_ref_part(rel_path: str) -> types.Part:
    im = Image.open(REPO_ROOT / rel_path).convert("RGBA")
    bg = Image.new("RGB", im.size, (255, 255, 255))
    bg.paste(im, mask=im.split()[3])
    buf = io.BytesIO()
    bg.save(buf, format="PNG")
    return types.Part.from_bytes(data=buf.getvalue(), mime_type="image/png")


def generate_image(
    client: genai.Client,
    name: str,
    prompt: str,
    ref_paths: list[str],
    model: str,
    aspect_ratio: str,
    image_size: str,
    sheet_dir: Path,
) -> Image.Image:
    contents: list[Any] = [build_ref_part(rp) for rp in ref_paths]
    contents.append(prompt)

    print(f"[{name}] Calling {model} ({image_size}, {aspect_ratio}) with {len(ref_paths)} refs...")
    resp = client.models.generate_content(
        model=model,
        contents=contents,
        config=types.GenerateContentConfig(
            response_modalities=["IMAGE"],
            image_config=types.ImageConfig(
                aspect_ratio=aspect_ratio,
                image_size=image_size,
            ),
        ),
    )

    for cand in resp.candidates or []:
        for part in cand.content.parts or []:
            if part.inline_data and part.inline_data.data:
                img = Image.open(io.BytesIO(part.inline_data.data))
                sheet_dir.mkdir(parents=True, exist_ok=True)
                raw_path = sheet_dir / f"{name}.png"
                img.save(raw_path)
                print(f"[{name}] Saved raw {img.size} ({img.mode}) -> {raw_path}")
                return img

    raise RuntimeError(f"[{name}] No image returned from {model}")


def process_batch_output(
    raw_img: Image.Image,
    spec: dict[str, Any],
    out_dir: Path,
    trim_margin: int = 2,
) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    mode = spec.get("mode", "grid2x2")
    outputs = spec["outputs"]

    if mode == "single":
        filename = outputs[0]["file"]
        target_size = tuple(outputs[0]["size"])
        transparent = spec.get("transparent", True)
        if transparent:
            rgba = (
                raw_img
                if raw_img.mode == "RGBA" and raw_img.getpixel((0, 0))[3] == 0
                else remove_white_bg_floodfill(raw_img)
            )
            final_img = crop_and_fit(rgba, target_size)
        else:
            final_img = raw_img.convert("RGB").resize(target_size, Image.Resampling.LANCZOS)
        out_path = out_dir / filename
        final_img.save(out_path, format="WEBP", quality=92, method=6)
        print(f"  -> Saved {out_path.relative_to(REPO_ROOT)} ({final_img.size} {final_img.mode})")
        return

    # 2x2 grid slicing (TL, TR, BL, BR)
    w, h = raw_img.size
    mw, mh = w // 2, h // 2
    boxes = [(0, 0, mw, mh), (mw, 0, w, mh), (0, mh, mw, h), (mw, mh, w, h)]

    for idx, item in enumerate(outputs):
        if not item or not item.get("file"):
            continue
        x0, y0, x1, y1 = boxes[idx]
        cell = raw_img.crop((x0 + trim_margin, y0 + trim_margin, x1 - trim_margin, y1 - trim_margin))
        if cell.mode == "RGBA" and cell.getpixel((0, 0))[3] == 0:
            rgba = cell
        else:
            rgba = remove_white_bg_floodfill(cell)
        rgba = remove_edge_stray_fragments(rgba)
        fitted = crop_and_fit(rgba, tuple(item["size"]))
        out_path = out_dir / item["file"]
        fitted.save(out_path, format="WEBP", quality=92, method=6)
        print(f"  -> Saved {out_path.relative_to(REPO_ROOT)} ({fitted.size} {fitted.mode})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Batch generate game assets via GCP Vertex AI.")
    parser.add_argument("preset", help="Batch preset JSON path (e.g. scripts/presets/prehistoric.json)")
    parser.add_argument("batches", nargs="*", help="Specific batch keys to run (default: all)")
    parser.add_argument("--project", default=DEFAULT_PROJECT_ID, help="GCP Project ID")
    parser.add_argument("--location", default=DEFAULT_LOCATION, help="Vertex AI location")
    parser.add_argument("--model", default=DEFAULT_MODEL, help="Gemini image model ID")
    parser.add_argument("--sheet-dir", default="/tmp/mobrush_sheets", help="Raw sheet output directory")
    parser.add_argument("--reslice", action="store_true", help="Re-slice existing raw sheets without API calls")
    parser.add_argument("--trim-margin", type=int, default=2, help="Inset pixels per quadrant edge")
    args = parser.parse_args()

    preset_data = json.loads(Path(args.preset).read_text(encoding="utf-8"))
    out_dir = REPO_ROOT / preset_data["output_dir"]
    batches: dict[str, dict[str, Any]] = preset_data["batches"]
    targets = args.batches or list(batches.keys())
    sheet_dir = Path(args.sheet_dir)

    client = None if args.reslice else get_client(args.project, args.location)

    for key in targets:
        if key not in batches:
            print(f"Error: batch '{key}' not found in {args.preset}", file=sys.stderr)
            sys.exit(1)
        spec = batches[key]
        if args.reslice:
            raw_path = sheet_dir / f"{key}.png"
            raw_img = Image.open(raw_path)
            print(f"[{key}] Re-slicing {raw_path} ({raw_img.size})...")
        else:
            mode = spec.get("mode", "grid2x2")
            prefix = f"{COMMON_GRID_RULES}\n" if mode == "grid2x2" and spec.get("use_grid_rules", True) else ""
            raw_img = generate_image(
                client=client,
                name=key,
                prompt=prefix + spec["prompt"],
                ref_paths=spec.get("refs", []),
                model=spec.get("model", args.model),
                aspect_ratio=spec.get("aspect_ratio", "1:1"),
                image_size=spec.get("image_size", "2K"),
                sheet_dir=sheet_dir,
            )
        process_batch_output(raw_img, spec, out_dir, trim_margin=args.trim_margin)

    print("ALL DONE!")


if __name__ == "__main__":
    main()

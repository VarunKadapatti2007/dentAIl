#!/usr/bin/env python3
"""
Convert corrections export JSON (from GET /api/xrays/corrections/export) into
YOLO-format label files so you can fine-tune the detection models on dentist edits.

Usage:
  python scripts/export_corrections_to_yolo.py corrections_export.json \\
    --images-dir ./learning_images --labels-dir ./learning_labels
  # Download images into learning_images (e.g. from imageUrl in the JSON).
  # Then create a dataset.yaml and run: yolo detect train data=dataset.yaml model=...
"""

import argparse
import json
import os
from pathlib import Path


def bbox_xyxy_to_yolo_xywh_norm(bbox: dict, img_w: int, img_h: int) -> tuple[float, float, float, float]:
    x, y, w, h = bbox["x"], bbox["y"], bbox["w"], bbox["h"]
    if img_w <= 0 or img_h <= 0:
        return 0.5, 0.5, 0.1, 0.1
    cx = (x + w / 2) / img_w
    cy = (y + h / 2) / img_h
    nw = w / img_w
    nh = h / img_h
    cx = max(0, min(1, cx))
    cy = max(0, min(1, cy))
    nw = max(0.001, min(1, nw))
    nh = max(0.001, min(1, nh))
    return cx, cy, nw, nh


def main() -> None:
    ap = argparse.ArgumentParser(description="Convert corrections export to YOLO labels")
    ap.add_argument("json_path", type=Path, help="Path to corrections_export.json")
    ap.add_argument("--images-dir", type=Path, default=Path("learning_images"))
    ap.add_argument("--labels-dir", type=Path, default=Path("learning_labels"))
    ap.add_argument("--class-id", type=int, default=0, help="YOLO class index for tooth")
    ap.add_argument("--split", type=float, default=None, help="Train fraction, e.g. 0.9 -> train/val split")
    args = ap.parse_args()

    with open(args.json_path) as f:
        data = json.load(f)

    examples = data.get("examples") or []
    args.labels_dir.mkdir(parents=True, exist_ok=True)
    args.images_dir.mkdir(parents=True, exist_ok=True)

    names: list[str] = []
    for i, ex in enumerate(examples):
        xray_id = ex.get("xrayId", f"ex_{i}")
        img_w = ex.get("width") or 800
        img_h = ex.get("height") or 600
        teeth = ex.get("teeth") or []
        # One label file per image (same base name as you use for the image)
        label_path = args.labels_dir / f"{xray_id}.txt"
        lines = []
        for t in teeth:
            bbox = t.get("bbox") or {}
            cx, cy, nw, nh = bbox_xyxy_to_yolo_xywh_norm(bbox, img_w, img_h)
            # class_id cx cy w h (normalized)
            lines.append(f"{args.class_id} {cx:.6f} {cy:.6f} {nw:.6f} {nh:.6f}")
        label_path.write_text("\n".join(lines) + ("\n" if lines else ""))
        names.append(xray_id)

    print(f"Wrote {len(names)} label files to {args.labels_dir}")
    print("Next: put images in", args.images_dir, "with the same base names as the label files (e.g. <xrayId>.png).")
    print("Then create a dataset.yaml and run Ultralytics training.")


if __name__ == "__main__":
    main()

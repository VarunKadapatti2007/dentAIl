import argparse
import json
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from ultralytics import YOLO


@dataclass(frozen=True)
class Box:
    xyxy: np.ndarray  # shape (4,) float32
    label: str


def iou_xyxy(a: np.ndarray, b: np.ndarray) -> float:
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    ix1 = max(ax1, bx1)
    iy1 = max(ay1, by1)
    ix2 = min(ax2, bx2)
    iy2 = min(ay2, by2)
    iw = max(0.0, ix2 - ix1)
    ih = max(0.0, iy2 - iy1)
    inter = iw * ih
    area_a = max(0.0, ax2 - ax1) * max(0.0, ay2 - ay1)
    area_b = max(0.0, bx2 - bx1) * max(0.0, by2 - by1)
    union = area_a + area_b - inter
    return float(inter / union) if union > 0 else 0.0


def coco_bbox_xywh_to_xyxy(b: List[float]) -> np.ndarray:
    x, y, w, h = map(float, b)
    return np.array([x, y, x + w, y + h], dtype=np.float32)


def load_coco(coco_json: Path):
    coco = json.loads(coco_json.read_text())
    if not isinstance(coco, dict) or "images" not in coco or "annotations" not in coco:
        raise ValueError("Expected COCO-style JSON with top-level 'images' and 'annotations'.")
    return coco


def build_cat_id_to_name(coco: dict, categories_key: str) -> Dict[int, str]:
    cats = coco.get(categories_key, [])
    out: Dict[int, str] = {}
    for c in cats:
        try:
            out[int(c["id"])] = str(c.get("name", c["id"]))
        except Exception:
            continue
    return out


def build_gt_boxes(
    coco: dict,
    images_dir: Path,
    class_key: str,
    categories_key: str,
) -> Dict[str, List[Box]]:
    img_id_to_name = {int(im["id"]): str(im["file_name"]) for im in coco["images"]}
    cat_id_to_name = build_cat_id_to_name(coco, categories_key)

    by_fname: Dict[str, List[Box]] = defaultdict(list)
    for ann in coco["annotations"]:
        if "bbox" not in ann or class_key not in ann or "image_id" not in ann:
            continue
        fname = img_id_to_name.get(int(ann["image_id"]))
        if not fname:
            continue
        if not (images_dir / fname).exists():
            continue
        cat_id = int(ann[class_key])
        label = cat_id_to_name.get(cat_id, str(cat_id))
        by_fname[fname].append(Box(xyxy=coco_bbox_xywh_to_xyxy(ann["bbox"]), label=str(label)))
    return by_fname


def predict_boxes(model: YOLO, image_path: Path, conf: float, imgsz: int) -> List[Box]:
    r = model(str(image_path), conf=conf, imgsz=imgsz, verbose=False)[0]
    if not hasattr(r, "boxes") or r.boxes is None or len(r.boxes) == 0:
        return []

    xyxy = r.boxes.xyxy.cpu().numpy().astype(np.float32)
    cls = r.boxes.cls.cpu().numpy().astype(np.int32)
    names = model.names  # dict[int,str]

    out: List[Box] = []
    for i in range(xyxy.shape[0]):
        out.append(Box(xyxy=xyxy[i], label=str(names[int(cls[i])])))
    return out


def greedy_match(
    gt: List[Box],
    pred: List[Box],
    iou_thresh: float,
) -> Tuple[List[Tuple[Box, Box, float]], List[Box], List[Box]]:
    """
    Returns:
      - matches: list of (gt_box, pred_box, iou)
      - unmatched_gt
      - unmatched_pred
    """
    if not gt:
        return [], [], pred[:]
    if not pred:
        return [], gt[:], []

    used_pred = set()
    matches: List[Tuple[Box, Box, float]] = []

    for g in gt:
        best_j = None
        best_iou = 0.0
        for j, p in enumerate(pred):
            if j in used_pred:
                continue
            val = iou_xyxy(g.xyxy, p.xyxy)
            if val > best_iou:
                best_iou = val
                best_j = j
        if best_j is not None and best_iou >= iou_thresh:
            used_pred.add(best_j)
            matches.append((g, pred[best_j], best_iou))

    unmatched_gt = [g for g in gt if all(m[0] is not g for m in matches)]
    unmatched_pred = [p for j, p in enumerate(pred) if j not in used_pred]
    return matches, unmatched_gt, unmatched_pred


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--coco-json", type=str, required=True, help="Path to COCO JSON label file.")
    ap.add_argument("--images-dir", type=str, required=True, help="Directory containing images referenced by COCO.")
    ap.add_argument(
        "--task",
        type=str,
        choices=["quadrant", "enumeration", "disease"],
        required=True,
        help="Which label head to evaluate.",
    )
    ap.add_argument(
        "--model",
        type=str,
        default=None,
        help="Path to .pt. If omitted, uses ai-service/models/<task>_best.pt",
    )
    ap.add_argument("--imgsz", type=int, default=640)
    ap.add_argument("--conf", type=float, default=0.25)
    ap.add_argument("--iou", type=float, default=0.5)
    ap.add_argument("--limit", type=int, default=0, help="Optional limit on number of images (0 = all).")
    ap.add_argument(
        "--focus",
        type=str,
        default="",
        help="Optional class name to report focused precision/recall for (e.g. 'Caries').",
    )
    args = ap.parse_args()

    coco_json = Path(args.coco_json)
    images_dir = Path(args.images_dir)
    if not coco_json.exists():
        raise SystemExit(f"Missing COCO JSON: {coco_json}")
    if not images_dir.exists():
        raise SystemExit(f"Missing images dir: {images_dir}")

    if args.task == "quadrant":
        class_key, categories_key, default_model = "category_id", "categories", "quadrant_best.pt"
    elif args.task == "enumeration":
        class_key, categories_key, default_model = "category_id_2", "categories_2", "enumeration_best.pt"
    else:
        class_key, categories_key, default_model = "category_id_3", "categories_3", "disease_best.pt"

    model_path = Path(args.model) if args.model else (Path(__file__).resolve().parent.parent / "models" / default_model)
    if not model_path.exists():
        raise SystemExit(f"Missing model weights: {model_path}")

    coco = load_coco(coco_json)
    gt_by_fname = build_gt_boxes(coco, images_dir, class_key=class_key, categories_key=categories_key)
    fnames = sorted(gt_by_fname.keys())
    if args.limit and args.limit > 0:
        fnames = fnames[: args.limit]

    print(f"Loaded GT for {len(gt_by_fname)} images. Evaluating {len(fnames)}.")
    print(f"Model: {model_path}")
    model = YOLO(str(model_path))

    tp = fp = fn = 0
    label_correct = 0
    label_total = 0
    confusion: Dict[str, Counter] = defaultdict(Counter)
    ious: List[float] = []

    # Per-class detection accounting (matched-by-IoU classification view).
    per_tp: Counter = Counter()
    per_fp: Counter = Counter()
    per_fn: Counter = Counter()

    for fname in fnames:
        img_path = images_dir / fname
        gt = gt_by_fname[fname]
        pred = predict_boxes(model, img_path, conf=args.conf, imgsz=args.imgsz)

        matches, unmatched_gt, unmatched_pred = greedy_match(gt, pred, iou_thresh=args.iou)
        fn += len(unmatched_gt)
        fp += len(unmatched_pred)
        for g in unmatched_gt:
            per_fn[g.label] += 1
        for p in unmatched_pred:
            per_fp[p.label] += 1

        for g, p, iou_val in matches:
            ious.append(iou_val)
            label_total += 1
            if g.label == p.label:
                tp += 1
                label_correct += 1
                per_tp[g.label] += 1
            else:
                # correct localization but wrong class counts as FP+FN from classification perspective
                fp += 1
                fn += 1
                per_fp[p.label] += 1
                per_fn[g.label] += 1
            confusion[g.label][p.label] += 1

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    acc = label_correct / label_total if label_total > 0 else 0.0
    mean_iou = float(np.mean(ious)) if ious else 0.0

    print("\n=== Results ===")
    print(f"task: {args.task}")
    print(f"images evaluated: {len(fnames)}")
    print(f"TP: {tp}  FP: {fp}  FN: {fn}")
    print(f"precision: {precision:.4f}")
    print(f"recall:    {recall:.4f}")
    print(f"label acc on matched: {acc:.4f}  (matched={label_total})")
    print(f"mean IoU of matched:  {mean_iou:.4f}")

    print("\n=== Confusion (top) ===")
    for gt_label, ctr in sorted(confusion.items(), key=lambda kv: sum(kv[1].values()), reverse=True):
        top = ctr.most_common(5)
        total = sum(ctr.values())
        print(f"GT {gt_label} (n={total}): {top}")

    # Per-class report
    all_labels = sorted(set(list(per_tp.keys()) + list(per_fp.keys()) + list(per_fn.keys())))
    if all_labels:
        print("\n=== Per-class precision/recall ===")
        for lbl in all_labels:
            _tp = per_tp[lbl]
            _fp = per_fp[lbl]
            _fn = per_fn[lbl]
            p = _tp / (_tp + _fp) if (_tp + _fp) else 0.0
            r = _tp / (_tp + _fn) if (_tp + _fn) else 0.0
            print(f"{lbl:>20s}  TP={_tp:5d} FP={_fp:5d} FN={_fn:5d}  P={p:.3f} R={r:.3f}")

    if args.focus:
        lbl = args.focus
        _tp = per_tp[lbl]
        _fp = per_fp[lbl]
        _fn = per_fn[lbl]
        p = _tp / (_tp + _fp) if (_tp + _fp) else 0.0
        r = _tp / (_tp + _fn) if (_tp + _fn) else 0.0
        print("\n=== Focus ===")
        print(f"{lbl}: TP={_tp} FP={_fp} FN={_fn}  precision={p:.4f} recall={r:.4f}")


if __name__ == "__main__":
    main()


"""
Dental X-ray inference module.
Provides a deterministic mock that generates anatomically plausible annotations
based on image dimensions. Switch USE_MOCK=false when a trained model is ready.
"""

import time
import random
import uuid
from typing import Any, Optional
from PIL import Image
import io
import os

import numpy as np

try:
    # Heavy import; only required when USE_MOCK=false
    from ultralytics import YOLO  # type: ignore
    import torch
except Exception:  # pragma: no cover
    YOLO = None  # type: ignore
    torch = None  # type: ignore

# Universal numbering to FDI mapping
UNIVERSAL_TO_FDI = {
    1: "18", 2: "17", 3: "16", 4: "15", 5: "14", 6: "13", 7: "12", 8: "11",
    9: "21", 10: "22", 11: "23", 12: "24", 13: "25", 14: "26", 15: "27", 16: "28",
    17: "38", 18: "37", 19: "36", 20: "35", 21: "34", 22: "33", 23: "32", 24: "31",
    25: "41", 26: "42", 27: "43", 28: "44", 29: "45", 30: "46", 31: "47", 32: "48",
}

FDI_TO_UNIVERSAL = {v: k for k, v in UNIVERSAL_TO_FDI.items()}

CONDITION_TYPES = ["root_canal", "crown", "filling", "caries", "implant", "lesion"]


def _generate_tooth_positions(width: int, height: int) -> list[dict[str, Any]]:
    """Generate anatomically plausible tooth bounding boxes for a panoramic X-ray."""
    teeth = []
    mid_x = width / 2
    mid_y = height / 2

    # Upper arch: teeth 1-16 (right to left in panoramic view)
    upper_y_base = mid_y * 0.35
    # Lower arch: teeth 17-32
    lower_y_base = mid_y * 1.35

    tooth_w = width * 0.045
    tooth_h = height * 0.12
    spacing = width * 0.055

    # Seed based on dimensions for determinism per image
    rng = random.Random(width * 1000 + height)

    # Randomly select 4 teeth to be "missing"
    all_teeth = list(range(1, 33))
    missing = set(rng.sample([1, 16, 17, 32], k=rng.randint(2, 4)))

    for tooth_num in all_teeth:
        if tooth_num in missing:
            continue

        is_upper = tooth_num <= 16

        if is_upper:
            # Teeth 1-8: right side (left in image), 9-16: left side (right in image)
            if tooth_num <= 8:
                idx = 8 - tooth_num  # 0-7, right to center
                x = mid_x - (idx + 1) * spacing
            else:
                idx = tooth_num - 9  # 0-7, center to left
                x = mid_x + idx * spacing

            y_jitter = rng.uniform(-height * 0.02, height * 0.02)
            # Molars are deeper
            molar_offset = 0
            if tooth_num in [1, 2, 3, 14, 15, 16]:
                molar_offset = height * 0.03
            y = upper_y_base + y_jitter + molar_offset
        else:
            if tooth_num <= 24:
                idx = 24 - tooth_num  # 0-7
                x = mid_x - (idx + 1) * spacing
            else:
                idx = tooth_num - 25  # 0-7
                x = mid_x + idx * spacing

            y_jitter = rng.uniform(-height * 0.02, height * 0.02)
            molar_offset = 0
            if tooth_num in [17, 18, 19, 30, 31, 32]:
                molar_offset = -height * 0.03
            y = lower_y_base + y_jitter + molar_offset

        # Size variation for molars vs incisors
        if tooth_num in [1, 2, 3, 14, 15, 16, 17, 18, 19, 30, 31, 32]:
            tw = tooth_w * rng.uniform(1.1, 1.3)
            th = tooth_h * rng.uniform(1.0, 1.2)
        elif tooth_num in [6, 7, 8, 9, 10, 11, 22, 23, 24, 25, 26, 27]:
            tw = tooth_w * rng.uniform(0.7, 0.9)
            th = tooth_h * rng.uniform(0.9, 1.0)
        else:
            tw = tooth_w * rng.uniform(0.9, 1.1)
            th = tooth_h * rng.uniform(0.95, 1.05)

        # Clamp to image bounds
        x = max(tooth_w, min(x, width - tw - 5))
        y = max(5, min(y, height - th - 5))

        confidence = rng.uniform(0.82, 0.98)

        # Assign conditions to ~30% of teeth
        conditions = []
        status = "normal"
        if rng.random() < 0.30:
            cond_type = rng.choice(CONDITION_TYPES)
            conditions.append({
                "type": cond_type,
                "confidence": round(rng.uniform(0.70, 0.95), 2),
                "severity": rng.choice(["mild", "moderate", "severe"]),
            })
            status = "concern"

        arch = "upper" if is_upper else "lower"
        fdi = UNIVERSAL_TO_FDI.get(tooth_num, str(tooth_num))

        teeth.append({
            "id": f"tooth_{tooth_num}",
            "tooth_number": tooth_num,
            "fdi_number": fdi,
            "arch": arch,
            "bbox": {
                "x": round(x),
                "y": round(y),
                "w": round(tw),
                "h": round(th),
            },
            "mask_points": [
                [round(x), round(y)],
                [round(x + tw), round(y)],
                [round(x + tw), round(y + th)],
                [round(x), round(y + th)],
            ],
            "confidence": round(confidence, 2),
            "conditions": conditions,
            "status": status,
        })

    return teeth, sorted(list(missing))


def _generate_crowding_regions(
    teeth: list[dict], width: int, height: int
) -> list[dict[str, Any]]:
    """Generate crowding regions where teeth are close together."""
    rng = random.Random(width + height)
    regions = []

    if rng.random() < 0.6:
        # Upper anterior crowding
        upper_front = [t for t in teeth if t["tooth_number"] in range(6, 12)]
        if len(upper_front) >= 3:
            min_x = min(t["bbox"]["x"] for t in upper_front)
            max_x = max(t["bbox"]["x"] + t["bbox"]["w"] for t in upper_front)
            min_y = min(t["bbox"]["y"] for t in upper_front)
            max_y = max(t["bbox"]["y"] + t["bbox"]["h"] for t in upper_front)
            pad = 10
            regions.append({
                "id": f"crowd_{uuid.uuid4().hex[:8]}",
                "points": [
                    {"x": min_x - pad, "y": min_y - pad},
                    {"x": max_x + pad, "y": min_y - pad},
                    {"x": max_x + pad, "y": max_y + pad},
                    {"x": min_x - pad, "y": max_y + pad},
                ],
                "score": round(rng.uniform(0.5, 0.85), 2),
                "arch": "upper",
                "label": "Crowding candidate — tight spacing detected",
            })

    if rng.random() < 0.4:
        lower_front = [t for t in teeth if t["tooth_number"] in range(22, 28)]
        if len(lower_front) >= 3:
            min_x = min(t["bbox"]["x"] for t in lower_front)
            max_x = max(t["bbox"]["x"] + t["bbox"]["w"] for t in lower_front)
            min_y = min(t["bbox"]["y"] for t in lower_front)
            max_y = max(t["bbox"]["y"] + t["bbox"]["h"] for t in lower_front)
            pad = 10
            regions.append({
                "id": f"crowd_{uuid.uuid4().hex[:8]}",
                "points": [
                    {"x": min_x - pad, "y": min_y - pad},
                    {"x": max_x + pad, "y": min_y - pad},
                    {"x": max_x + pad, "y": max_y + pad},
                    {"x": min_x - pad, "y": max_y + pad},
                ],
                "score": round(rng.uniform(0.4, 0.75), 2),
                "arch": "lower",
                "label": "Lower anterior crowding — mild overlap",
            })

    return regions


def _generate_heatmap(
    teeth: list[dict], width: int, height: int
) -> list[dict[str, Any]]:
    """Generate heatmap concern points near teeth with conditions."""
    rng = random.Random(width * height)
    points = []

    concern_teeth = [t for t in teeth if t["status"] == "concern"]
    for tooth in concern_teeth:
        cx = tooth["bbox"]["x"] + tooth["bbox"]["w"] / 2
        cy = tooth["bbox"]["y"] + tooth["bbox"]["h"] / 2
        points.append({
            "x": round(cx + rng.uniform(-15, 15)),
            "y": round(cy + rng.uniform(-15, 15)),
            "value": round(rng.uniform(0.5, 0.95), 2),
        })

    # Add a few random low-concern points
    for _ in range(rng.randint(2, 5)):
        points.append({
            "x": rng.randint(int(width * 0.1), int(width * 0.9)),
            "y": rng.randint(int(height * 0.1), int(height * 0.9)),
            "value": round(rng.uniform(0.1, 0.4), 2),
        })

    return points


def run_mock_inference(image_bytes: bytes) -> dict[str, Any]:
    """
    Run deterministic mock inference on an X-ray image.
    Returns structured annotation JSON matching the real model output format.
    """
    start_time = time.time()

    img = Image.open(io.BytesIO(image_bytes))
    width, height = img.size

    teeth, missing_teeth = _generate_tooth_positions(width, height)
    crowding_regions = _generate_crowding_regions(teeth, width, height)
    heatmap = _generate_heatmap(teeth, width, height)

    teeth_with_conditions = len([t for t in teeth if t["conditions"]])
    processing_time = round((time.time() - start_time) * 1000 + random.uniform(800, 2000))

    overall_concern = "low"
    if teeth_with_conditions > 4:
        overall_concern = "high"
    elif teeth_with_conditions > 2:
        overall_concern = "moderate"

    return {
        "model_version": "yolo_v8_dental_mock_v1",
        "processing_time_ms": processing_time,
        "image_width": width,
        "image_height": height,
        "teeth": teeth,
        "crowding_regions": crowding_regions,
        "heatmap": heatmap,
        "summary": {
            "total_teeth_detected": len(teeth),
            "missing_teeth": missing_teeth,
            "teeth_with_conditions": teeth_with_conditions,
            "crowding_detected": len(crowding_regions) > 0,
            "overall_concern_level": overall_concern,
        },
    }


def _box_iou_xyxy(a: "torch.Tensor", b: "torch.Tensor") -> "torch.Tensor":
    if a.numel() == 0 or b.numel() == 0:
        return torch.zeros((a.shape[0], b.shape[0]), dtype=torch.float32)
    area_a = (a[:, 2] - a[:, 0]).clamp(0) * (a[:, 3] - a[:, 1]).clamp(0)
    area_b = (b[:, 2] - b[:, 0]).clamp(0) * (b[:, 3] - b[:, 1]).clamp(0)
    lt = torch.max(a[:, None, :2], b[None, :, :2])
    rb = torch.min(a[:, None, 2:], b[None, :, 2:])
    wh = (rb - lt).clamp(min=0)
    inter = wh[:, :, 0] * wh[:, :, 1]
    union = area_a[:, None] + area_b[None, :] - inter
    return inter / (union + 1e-9)


def _centers_xyxy(xyxy: "torch.Tensor") -> "torch.Tensor":
    return torch.stack([(xyxy[:, 0] + xyxy[:, 2]) / 2, (xyxy[:, 1] + xyxy[:, 3]) / 2], dim=1)


def _severity_from_conf(conf: float) -> str:
    if conf >= 0.75:
        return "severe"
    if conf >= 0.50:
        return "moderate"
    return "mild"


def _disease_to_condition_type(name: str) -> str:
    n = name.strip().lower()
    if n == "caries":
        return "caries"
    if n == "deep caries":
        return "deep_caries"
    if n == "periapical lesion":
        return "periapical_lesion"
    if n == "impacted":
        return "impacted"
    return n.replace(" ", "_")


def _normalize_disease_for_caries_only(name: str) -> Optional[str]:
    """
    When tuning caries performance, optionally restrict conditions to caries-like labels only.
    Returns normalized label or None if it should be dropped.
    """
    n = name.strip().lower()
    if n == "caries":
        return "Caries"
    if n == "deep caries":
        # Treat as caries for phase-1 tuning; we can split later.
        return "Caries"
    return None


def _normalize_disease_for_caries_and_deep(name: str) -> Optional[str]:
    """
    When tuning caries performance, optionally restrict conditions to caries-like labels only,
    but keep Caries vs Deep Caries separate.
    Returns normalized label or None if it should be dropped.
    """
    n = name.strip().lower()
    if n == "caries":
        return "Caries"
    if n == "deep caries":
        return "Deep Caries"
    return None


def _normalize_disease_for_caries_deep_impacted(name: str) -> Optional[str]:
    """
    Restrict conditions to Caries, Deep Caries, and Impacted.
    Returns normalized label or None if it should be dropped.
    """
    n = name.strip().lower()
    if n == "caries":
        return "Caries"
    if n == "deep caries":
        return "Deep Caries"
    if n == "impacted":
        return "Impacted"
    return None


def _infer_quadrant_from_box(xyxy: "torch.Tensor", width: int, height: int) -> str:
    """
    Fallback quadrant inference from box center.

    Assumes panoramic-style layout (common): patient's right appears on image left.
    FDI quadrants:
      1: upper right, 2: upper left, 3: lower left, 4: lower right (patient perspective)
    """
    x1, y1, x2, y2 = [float(v) for v in xyxy.tolist()]
    cx = (x1 + x2) / 2.0
    cy = (y1 + y2) / 2.0
    left_side = cx < (width / 2.0)   # image-left ~ patient-right
    upper = cy < (height / 2.0)

    if upper and left_side:
        return "1"
    if upper and not left_side:
        return "2"
    if not upper and not left_side:
        return "3"
    return "4"


class DentalYoloEnsemble:
    """
    Loads three YOLOv8 detectors and merges their predictions into a single list
    of tooth annotations compatible with the server's expected schema.
    """

    def __init__(
        self,
        quadrant_path: str,
        enumeration_path: str,
        disease_path: str,
        device: Optional[str] = None,
    ):
        if YOLO is None or torch is None:
            raise RuntimeError(
                "ultralytics/torch not available. Install ai-service requirements and ensure torch is installed."
            )

        self.quad = YOLO(quadrant_path)
        self.enum = YOLO(enumeration_path)
        self.dis = YOLO(disease_path)

        # Optional: pin device ("cpu", "cuda:0")
        self.device = device

    @torch.inference_mode()
    def infer(
        self,
        image_bytes: bytes,
        imgsz: int = 640,
        conf_quad: float = 0.25,
        conf_enum: float = 0.25,
        # High-precision default for disease predictions (tune via env by passing different value from run_real_inference)
        conf_dis: float = 0.50,
        iou_match: float = 0.10,
        max_center_dist_px: float = 150.0,
    ) -> dict[str, Any]:
        start_time = time.time()
        disease_mode = os.getenv("DISEASE_MODE", "all").strip().lower()
        lesion_conf = float(os.getenv("LESION_CONF", "0.35"))

        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        width, height = img.size
        np_img = np.array(img)

        # Run three detectors
        rq = self.quad(np_img, imgsz=imgsz, conf=conf_quad, verbose=False, device=self.device)[0]
        re = self.enum(np_img, imgsz=imgsz, conf=conf_enum, verbose=False, device=self.device)[0]
        rd = self.dis(np_img, imgsz=imgsz, conf=conf_dis, verbose=False, device=self.device)[0]

        Q = rq.boxes.xyxy.cpu() if len(rq.boxes) else torch.empty((0, 4))
        E = re.boxes.xyxy.cpu() if len(re.boxes) else torch.empty((0, 4))
        D = rd.boxes.xyxy.cpu() if len(rd.boxes) else torch.empty((0, 4))

        q_cls = rq.boxes.cls.cpu().long() if len(rq.boxes) else torch.empty((0,), dtype=torch.long)
        e_cls = re.boxes.cls.cpu().long() if len(re.boxes) else torch.empty((0,), dtype=torch.long)
        d_cls = rd.boxes.cls.cpu().long() if len(rd.boxes) else torch.empty((0,), dtype=torch.long)

        q_conf = rq.boxes.conf.cpu() if len(rq.boxes) else torch.empty((0,), dtype=torch.float32)
        e_conf = re.boxes.conf.cpu() if len(re.boxes) else torch.empty((0,), dtype=torch.float32)
        d_conf = rd.boxes.conf.cpu() if len(rd.boxes) else torch.empty((0,), dtype=torch.float32)

        # Anchor "teeth" on enumeration detections (per-tooth boxes).
        # Quadrant detections tend to be large regions and will look like 4 big boxes in the UI.
        if len(E) == 0:
            processing_time = round((time.time() - start_time) * 1000)
            return {
                "model_version": "yolo_v8_dental_v1",
                "processing_time_ms": processing_time,
                "image_width": width,
                "image_height": height,
                "teeth": [],
                "crowding_regions": [],
                "heatmap": [],
                "summary": {
                    "total_teeth_detected": 0,
                    "missing_teeth": [],
                    "teeth_with_conditions": 0,
                    "crowding_detected": False,
                    "overall_concern_level": "low",
                },
            }

        # Match quadrant/disease onto each tooth box.
        iou_eq = _box_iou_xyxy(E, Q) if len(Q) else None
        iou_ed = _box_iou_xyxy(E, D) if len(D) else None

        cE = _centers_xyxy(E)
        cQ = _centers_xyxy(Q) if len(Q) else None
        cD = _centers_xyxy(D) if len(D) else None

        teeth: list[dict[str, Any]] = []
        teeth_with_conditions = 0
        best_by_fdi: dict[str, tuple[float, dict[str, Any]]] = {}

        for i in range(len(E)):
            # Tooth enumeration (1..8) from enumeration model
            enum_name = str(self.enum.names[int(e_cls[i].item())])
            tooth_conf = float(e_conf[i].item())

            # --- QUADRANT match (IoU else nearest-center) ---
            quadrant = ""
            if len(Q):
                j = int(torch.argmax(iou_eq[i]).item()) if iou_eq is not None else None
                best_iou = float(iou_eq[i, j]) if (iou_eq is not None and j is not None) else 0.0
                if best_iou >= iou_match:
                    quadrant = str(self.quad.names[int(q_cls[j].item())])  # "1".."4"
                elif cQ is not None:
                    dist = torch.norm(cQ - cE[i], dim=1)
                    j2 = int(torch.argmin(dist).item())
                    if float(dist[j2]) <= max_center_dist_px:
                        quadrant = str(self.quad.names[int(q_cls[j2].item())])

            if quadrant not in ("1", "2", "3", "4"):
                quadrant = _infer_quadrant_from_box(E[i], width=width, height=height)

            arch = "upper" if quadrant in ("1", "2") else "lower"

            # --- DISEASE match (IoU else nearest-center) ---
            dis_name = None
            dis_score = None
            if len(D):
                k = int(torch.argmax(iou_ed[i]).item()) if iou_ed is not None else None
                best_iou = float(iou_ed[i, k]) if (iou_ed is not None and k is not None) else 0.0
                if best_iou >= iou_match:
                    dis_name = str(self.dis.names[int(d_cls[k].item())])
                    dis_score = float(d_conf[k].item())
                elif cD is not None:
                    dist = torch.norm(cD - cE[i], dim=1)
                    k2 = int(torch.argmin(dist).item())
                    if float(dist[k2]) <= max_center_dist_px:
                        dis_name = str(self.dis.names[int(d_cls[k2].item())])
                        dis_score = float(d_conf[k2].item())

            # Enforce thresholds on matched disease (even after matching).
            # Default is high precision (conf_dis). Lesions can use a lower threshold (LESION_CONF).
            if dis_score is not None and dis_name is not None:
                thresh = lesion_conf if dis_name.strip().lower() == "periapical lesion" else conf_dis
                if dis_score < thresh:
                    dis_name = None
                    dis_score = None

            # Optional tuning modes for disease labels
            if dis_name is not None:
                if disease_mode == "caries_only":
                    dis_name = _normalize_disease_for_caries_only(dis_name)
                    if dis_name is None:
                        dis_score = None
                elif disease_mode in ("caries_deep", "caries_and_deep"):
                    dis_name = _normalize_disease_for_caries_and_deep(dis_name)
                    if dis_name is None:
                        dis_score = None
                elif disease_mode in ("caries_deep_impacted", "caries_deep_impact", "caries_and_deep_and_impacted"):
                    dis_name = _normalize_disease_for_caries_deep_impacted(dis_name)
                    if dis_name is None:
                        dis_score = None

            # Box conversion to API format (x,y,w,h) from tooth box
            x1, y1, x2, y2 = [float(v) for v in E[i].tolist()]
            x = max(0.0, x1)
            y = max(0.0, y1)
            w = max(1.0, x2 - x1)
            h = max(1.0, y2 - y1)

            # FDI approximation: quadrant + enumeration (if available)
            fdi = ""
            universal = 0
            enum_digit = "".join(ch for ch in str(enum_name) if ch.isdigit())
            if quadrant in ("1", "2", "3", "4") and enum_digit:
                fdi = f"{quadrant}{enum_digit}"
                universal = int(FDI_TO_UNIVERSAL.get(fdi, 0))

            conditions = []
            status = "normal"
            if dis_name is not None and dis_score is not None:
                # Treat impacted as a condition as well so it shows up in the findings list.
                conditions.append(
                    {
                        "type": _disease_to_condition_type(dis_name),
                        "confidence": round(float(dis_score), 2),
                        "severity": _severity_from_conf(float(dis_score)),
                    }
                )
                status = "impacted" if _disease_to_condition_type(dis_name) == "impacted" else "concern"
                teeth_with_conditions += 1

            # Use universal tooth number when we can, else stable sequence ID
            # UI uses tooth_number as the primary label. Prefer FDI for consistency.
            if fdi:
                tooth_number = int(fdi)  # e.g. 36
                tooth_id = f"tooth_{fdi}"
            else:
                tooth_number = i + 1
                tooth_id = f"tooth_{tooth_number}"

            tooth_obj = {
                "id": tooth_id,
                "tooth_number": int(tooth_number),
                "fdi_number": fdi,
                "arch": arch,
                "bbox": {"x": round(x), "y": round(y), "w": round(w), "h": round(h)},
                "mask_points": [
                    [round(x), round(y)],
                    [round(x + w), round(y)],
                    [round(x + w), round(y + h)],
                    [round(x), round(y + h)],
                ],
                "confidence": round(float(tooth_conf), 2),
                "conditions": conditions,
                "status": status,
            }

            # De-duplicate by FDI: keep highest-confidence detection per tooth.
            if fdi:
                prev = best_by_fdi.get(fdi)
                if prev is None or tooth_conf > prev[0]:
                    best_by_fdi[fdi] = (tooth_conf, tooth_obj)
            else:
                teeth.append(tooth_obj)

        if best_by_fdi:
            teeth.extend([v[1] for v in best_by_fdi.values()])
            teeth.sort(key=lambda t: t.get("tooth_number", 0))

        overall_concern = "low"
        if teeth_with_conditions > 4:
            overall_concern = "high"
        elif teeth_with_conditions > 2:
            overall_concern = "moderate"

        processing_time = round((time.time() - start_time) * 1000)
        return {
            "model_version": "yolo_v8_dental_v1",
            "processing_time_ms": processing_time,
            "image_width": width,
            "image_height": height,
            "teeth": teeth,
            "crowding_regions": [],
            "heatmap": [],
            "summary": {
                "total_teeth_detected": len(teeth),
                "missing_teeth": [],
                "teeth_with_conditions": teeth_with_conditions,
                "crowding_detected": False,
                "overall_concern_level": overall_concern,
            },
        }


_ENSEMBLE: Optional[DentalYoloEnsemble] = None


def run_real_inference(image_bytes: bytes, model_dir: str) -> dict[str, Any]:
    """
    Real inference entrypoint used by FastAPI.
    Expects three weight files in model_dir. Filenames can be overridden via env vars:
      - QUADRANT_MODEL (default: quadrant_best.pt)
      - ENUMERATION_MODEL (default: enumeration_best.pt)
      - DISEASE_MODEL (default: disease_best.pt)
    """
    global _ENSEMBLE

    quad_name = os.getenv("QUADRANT_MODEL", "quadrant_best.pt")
    enum_name = os.getenv("ENUMERATION_MODEL", "enumeration_best.pt")
    dis_name = os.getenv("DISEASE_MODEL", "disease_best.pt")
    device = os.getenv("DEVICE")  # "cpu" or "cuda:0"

    quad_path = os.path.join(model_dir, quad_name)
    enum_path = os.path.join(model_dir, enum_name)
    dis_path = os.path.join(model_dir, dis_name)

    missing = [p for p in (quad_path, enum_path, dis_path) if not os.path.exists(p)]
    if missing:
        raise FileNotFoundError(f"Missing model weights: {missing}. Place them under {model_dir}.")

    if _ENSEMBLE is None:
        _ENSEMBLE = DentalYoloEnsemble(
            quadrant_path=quad_path,
            enumeration_path=enum_path,
            disease_path=dis_path,
            device=device,
        )

    return _ENSEMBLE.infer(image_bytes)

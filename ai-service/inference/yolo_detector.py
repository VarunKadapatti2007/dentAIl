"""
Dental X-ray inference module.
Provides a deterministic mock that generates anatomically plausible annotations
based on image dimensions. Switch USE_MOCK=false when a trained model is ready.
"""

import time
import random
import uuid
from typing import Any
from PIL import Image
import io

# Universal numbering to FDI mapping
UNIVERSAL_TO_FDI = {
    1: "18", 2: "17", 3: "16", 4: "15", 5: "14", 6: "13", 7: "12", 8: "11",
    9: "21", 10: "22", 11: "23", 12: "24", 13: "25", 14: "26", 15: "27", 16: "28",
    17: "38", 18: "37", 19: "36", 20: "35", 21: "34", 22: "33", 23: "32", 24: "31",
    25: "41", 26: "42", 27: "43", 28: "44", 29: "45", 30: "46", 31: "47", 32: "48",
}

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

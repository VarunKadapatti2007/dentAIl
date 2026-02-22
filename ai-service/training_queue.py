"""
Training queue: receive jobs from the server when a doctor approves an annotation,
fetch export data from the server, and run model training on the approved data.
"""

import json
import os
import subprocess
import threading
import time
from pathlib import Path

try:
    import requests
except ImportError:
    requests = None

QUEUE_FILE = Path(__file__).resolve().parent / "training_jobs.json"
EXPORT_DIR = Path(__file__).resolve().parent / "training_export"
EXPORT_DIR.mkdir(exist_ok=True)


def _load_queue() -> list:
    if not QUEUE_FILE.exists():
        return []
    try:
        with open(QUEUE_FILE) as f:
            return json.load(f)
    except Exception:
        return []


def _save_queue(jobs: list) -> None:
    with open(QUEUE_FILE, "w") as f:
        json.dump(jobs, f, indent=2)


def enqueue_job(annotation_id: str, xray_id: str, doctor_id: str) -> None:
    jobs = _load_queue()
    jobs.append({
        "annotationId": annotation_id,
        "xrayId": xray_id,
        "doctorId": doctor_id,
        "status": "pending",
        "enqueuedAt": time.time(),
    })
    _save_queue(jobs)


def _fetch_export(annotation_id: str) -> dict | None:
    server_url = os.getenv("SERVER_URL", "http://localhost:4000").rstrip("/")
    api_key = os.getenv("INTERNAL_API_KEY") or os.getenv("TRAINING_API_KEY")
    if not api_key:
        print("[training] INTERNAL_API_KEY not set, cannot fetch export")
        return None
    url = f"{server_url}/api/internal/training-export/{annotation_id}"
    try:
        r = requests.get(url, headers={"x-internal-key": api_key}, timeout=30)
        r.raise_for_status()
        return r.json()
    except Exception as e:
        print(f"[training] Fetch export failed: {e}")
        return None


def _export_to_yolo_format(data: dict, out_dir: Path) -> None:
    """Write one example to YOLO-style label file and record image URL for download."""
    out_dir.mkdir(parents=True, exist_ok=True)
    ann_id = data.get("annotationId", "unknown")
    img_w = data.get("width") or 800
    img_h = data.get("height") or 600
    teeth = data.get("teeth") or []
    lines = []
    for t in teeth:
        b = t.get("bbox") or {}
        x, y, w, h = b.get("x", 0), b.get("y", 0), b.get("w", 0), b.get("h", 0)
        cx = (x + w / 2) / img_w if img_w else 0.5
        cy = (y + h / 2) / img_h if img_h else 0.5
        nw = w / img_w if img_w else 0.1
        nh = h / img_h if img_h else 0.1
        cx = max(0, min(1, cx))
        cy = max(0, min(1, cy))
        lines.append(f"0 {cx:.6f} {cy:.6f} {nw:.6f} {nh:.6f}")
    label_path = out_dir / f"{ann_id}.txt"
    label_path.write_text("\n".join(lines) + ("\n" if lines else ""))
    meta_path = out_dir / f"{ann_id}_meta.json"
    meta_path.write_text(json.dumps({
        "imageUrl": data.get("imageUrl"),
        "width": img_w,
        "height": img_h,
    }))


def _run_training_cycle() -> None:
    """Process one pending job: fetch export, write YOLO labels, optionally run yolo train."""
    jobs = _load_queue()
    pending = [j for j in jobs if j.get("status") == "pending"]
    if not pending:
        return
    job = pending[0]
    ann_id = job.get("annotationId")
    if not ann_id:
        return
    if not requests:
        print("[training] requests not installed, skipping fetch")
        for i, j in enumerate(jobs):
            if j.get("annotationId") == ann_id:
                jobs[i] = {**j, "status": "skipped", "reason": "no_requests"}
                break
        _save_queue(jobs)
        return
    data = _fetch_export(ann_id)
    if not data:
        for i, j in enumerate(jobs):
            if j.get("annotationId") == ann_id:
                jobs[i] = {**j, "status": "failed", "reason": "fetch_failed"}
                break
        _save_queue(jobs)
        return
    out_dir = EXPORT_DIR / ann_id
    _export_to_yolo_format(data, out_dir)
    for i, j in enumerate(jobs):
        if j.get("annotationId") == ann_id:
            jobs[i] = {**j, "status": "exported", "exportPath": str(out_dir)}
            break
    _save_queue(jobs)
    # Optional: run Ultralytics training (e.g. fine-tune on new data)
    model_path = os.getenv("MODEL_PATH", "./models")
    enum_pt = Path(model_path) / "enumeration_best.pt"
    if enum_pt.exists() and os.getenv("RUN_TRAINING", "false").lower() == "true":
        dataset_yaml = out_dir / "dataset.yaml"
        if not dataset_yaml.exists():
            # Create minimal dataset.yaml pointing to this export
            dataset_yaml.write_text(f"""
path: {out_dir.resolve()}
train: .
val: .
names:
  0: tooth
""")
        try:
            subprocess.run(
                ["yolo", "detect", "train", "data=" + str(dataset_yaml), f"model={enum_pt}", "epochs=5", "imgsz=640"],
                cwd=Path(__file__).resolve().parent,
                timeout=3600,
                check=False,
            )
        except Exception as e:
            print(f"[training] yolo train failed: {e}")


def process_queue_background() -> None:
    """Run in a background thread to process the queue."""
    time.sleep(2)
    try:
        _run_training_cycle()
    except Exception as e:
        print(f"[training] background process error: {e}")


def trigger_process() -> None:
    thread = threading.Thread(target=process_queue_background, daemon=True)
    thread.start()


def _fetch_approved_annotations(doctor_id: str) -> list[tuple[str, str]]:
    """Returns list of (annotation_id, xray_id) for annotations where all teeth are approved."""
    server_url = os.getenv("SERVER_URL", "http://localhost:4000").rstrip("/")
    api_key = os.getenv("INTERNAL_API_KEY") or os.getenv("TRAINING_API_KEY")
    if not api_key or not requests:
        return []
    url = f"{server_url}/api/internal/approved-annotations"
    try:
        r = requests.get(
            url,
            params={"doctorId": doctor_id, "limit": 50},
            headers={"x-internal-key": api_key},
            timeout=30,
        )
        r.raise_for_status()
        data = r.json()
        anns = data.get("annotations") or []
        return [(a["annotationId"], a["xrayId"]) for a in anns if a.get("annotationId") and a.get("xrayId")]
    except Exception as e:
        print(f"[training] Fetch approved annotations failed: {e}")
        return []


def run_full_retrain(doctor_id: str) -> None:
    """When >= 5 x-rays have all teeth approved: enqueue all approved and process (export + optional train)."""
    anns = _fetch_approved_annotations(doctor_id)
    if len(anns) < 5:
        print(f"[training] Full retrain skipped: {len(anns)} approved (need >= 5)")
        return
    print(f"[training] Full retrain: {len(anns)} approved annotations for doctor {doctor_id[:8]}...")
    for ann_id, xray_id in anns:
        enqueue_job(ann_id, xray_id, doctor_id)
    for _ in range(min(len(anns), 50)):
        _run_training_cycle()
        pending = [j for j in _load_queue() if j.get("status") == "pending"]
        if not pending:
            break
        time.sleep(0.5)

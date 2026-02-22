# Learning from dentist corrections

When dentists edit annotations (resize boxes, add/remove teeth, add/remove conditions), the server stores each change in the `corrections` Firestore collection. You can use this data to improve the models.

## 1. Export corrections

From the app, use the API (with auth) or run a small script that calls:

```
GET /api/xrays/corrections/export?limit=500
```

Response shape:

```json
{
  "examples": [
    {
      "xrayId": "...",
      "imageUrl": "https://...",
      "width": 800,
      "height": 600,
      "teeth": [
        { "id": "...", "bbox": { "x": 10, "y": 20, "w": 40, "h": 50 }, "toothNumber": 18, "fdiNumber": "18", "arch": "upper" }
      ]
    }
  ],
  "count": 42
}
```

Save this to a file, e.g. `corrections_export.json`.

## 2. Convert to YOLO-style dataset

Run:

```bash
cd ai-service
python scripts/export_corrections_to_yolo.py path/to/corrections_export.json --images-dir ./learning_images --labels-dir ./learning_labels
```

- The script reads the JSON and writes one `.txt` label file per image (normalized xywh, one line per tooth).
- You must download images yourself (e.g. from `imageUrl`) into `--images-dir`, or use `--download` if you have `requests` and write URLs to a list for later download.
- Optionally use `--split 0.9` to output train/val split.

## 3. Fine-tune the model

Use Ultralytics to train on the new labels:

```bash
yolo detect train data=learning_dataset.yaml model=path/to/enumeration_best.pt epochs=20 imgsz=640
```

Create `learning_dataset.yaml` pointing to `learning_images` and `learning_labels` (see Ultralytics data format).

## 4. Deploy updated weights

Replace the `.pt` files in `ai-service/models/` with the new weights and restart the inference service. The more corrections you collect, the better the next training run.

---

## Automatic training when doctor approves

When a doctor **marks an annotation as reviewed** (e.g. approves all teeth and clicks "Mark as reviewed"), the server:

1. Stores the annotation in the `training_queue` Firestore collection.
2. Calls the AI service `POST /train/queue` with `{ annotationId, xrayId, doctorId }`.

The AI service then:

1. Enqueues the job in `ai-service/training_jobs.json`.
2. Runs a background task that fetches the approved annotation from the server (`GET /api/internal/training-export/:annotationId`) and writes YOLO-format labels to `ai-service/training_export/<annotationId>/`.
3. If `RUN_TRAINING=true` is set in the ai-service env, it will also run a short Ultralytics training cycle.

**Setup for auto-training:**

- **Server:** Set `INTERNAL_API_KEY` (or `TRAINING_API_KEY`) in `.env`. This protects the internal export endpoint and must match the ai-service.
- **AI service:** Set in `.env`:
  - `SERVER_URL=http://localhost:4000` (or your server URL)
  - `INTERNAL_API_KEY=<same secret as server>`
  - Optional: `RUN_TRAINING=true` to run YOLO training after each approved case (can be slow).
- Install `requests` in the ai-service (`pip install requests`).

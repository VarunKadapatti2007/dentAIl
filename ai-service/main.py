"""
DentalAI — FastAPI inference service.
Accepts dental X-ray images and returns structured annotation JSON.
"""

import os
from dotenv import load_dotenv
from fastapi import FastAPI, UploadFile, File, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from inference.yolo_detector import run_mock_inference, run_real_inference
from training_queue import enqueue_job, trigger_process, run_full_retrain

load_dotenv()

app = FastAPI(
    title="DentalAI Inference Service",
    version="1.0.0",
    description="AI-powered dental X-ray analysis",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"
MODEL_PATH = os.getenv("MODEL_PATH", "./models")


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "model": "yolo_v8_dental_mock" if USE_MOCK else "yolo_v8_dental",
        "version": "1.0",
        "mock_mode": USE_MOCK,
    }


@app.get("/models")
async def list_models():
    models = []
    if USE_MOCK:
        models.append({
            "name": "yolo_v8_dental_mock_v1",
            "type": "mock",
            "status": "loaded",
            "description": "Deterministic mock for development",
        })
    else:
        model_file = os.path.join(MODEL_PATH, "yolo_dental.pt")
        models.append({
            "name": "yolo_v8_dental_v1",
            "type": "yolo",
            "status": "loaded" if os.path.exists(model_file) else "not_found",
            "path": model_file,
        })
    return {"models": models}


@app.post("/infer")
async def infer(image: UploadFile = File(...)):
    """Run inference on an uploaded dental X-ray image."""
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    image_bytes = await image.read()
    if len(image_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image file")

    if USE_MOCK:
        result = run_mock_inference(image_bytes)
    else:
        try:
            result = run_real_inference(image_bytes, MODEL_PATH)
        except FileNotFoundError as e:
            raise HTTPException(status_code=500, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Inference failed: {e}")

    return result


@app.post("/train/queue")
async def train_queue(body: dict = Body(...)):
    """
    Enqueue an approved annotation for model training.
    Called by the server when a doctor marks an annotation as reviewed.
    """
    annotation_id = body.get("annotationId")
    xray_id = body.get("xrayId")
    doctor_id = body.get("doctorId")
    if not annotation_id or not xray_id:
        raise HTTPException(status_code=400, detail="annotationId and xrayId required")
    enqueue_job(
        annotation_id=annotation_id,
        xray_id=xray_id,
        doctor_id=doctor_id or "",
    )
    trigger_process()
    return {"status": "queued", "annotationId": annotation_id}


@app.post("/train/run")
async def train_run(body: dict = Body(...)):
    """
    Run full model retrain when at least 5 x-rays have all teeth approved.
    Called by the server when an annotation update results in >= 5 approved annotations for the doctor.
    """
    doctor_id = body.get("doctorId")
    if not doctor_id:
        raise HTTPException(status_code=400, detail="doctorId required")
    import threading
    thread = threading.Thread(target=run_full_retrain, args=(doctor_id,), daemon=True)
    thread.start()
    return {"status": "started", "message": "Full retrain running in background"}


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)

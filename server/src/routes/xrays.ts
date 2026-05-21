import { Router, Response } from 'express';
import multer from 'multer';
import axios from 'axios';
import FormData from 'form-data';
import PDFDocument from 'pdfkit';
import { firestore, storageBucket } from '../services/firebase';
import {
  isLocalImagePath,
  localUploadUrl,
  readLocalUpload,
  saveLocalUpload,
  useLocalStorage,
} from '../services/localStorage';
import { AuthenticatedRequest } from '../types';
import admin from 'firebase-admin';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'application/dicom'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PNG, JPG, JPEG, and DICOM are allowed.'));
    }
  },
});

function paramStr(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

// POST /api/xrays/upload — upload X-ray image
router.post(
  '/upload',
  upload.single('image'),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const doctorId = req.user!.uid;
      const file = req.file;

      if (!file) {
        res.status(400).json({ error: 'No image file provided' });
        return;
      }

      const { caseId, patientId, xrayType } = req.body;
      if (!caseId || !patientId) {
        res.status(400).json({ error: 'Missing required fields: caseId, patientId' });
        return;
      }

      // Verify case belongs to doctor
      const caseDoc = await firestore.collection('cases').doc(caseId).get();
      if (!caseDoc.exists || caseDoc.data()?.doctorId !== doctorId) {
        res.status(403).json({ error: 'Case not found or access denied' });
        return;
      }

      // Upload image (local dev storage or Firebase Storage)
      const timestamp = Date.now();
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `xrays/${doctorId}/${caseId}/${timestamp}_${safeName}`;

      let imageUrl: string;
      let imagePath: string;

      if (useLocalStorage()) {
        await saveLocalUpload(storagePath, file.buffer);
        imagePath = `local:${storagePath}`;
        imageUrl = localUploadUrl(storagePath);
      } else {
        const fileRef = storageBucket.file(storagePath);

        await fileRef.save(file.buffer, {
          metadata: {
            contentType: file.mimetype,
          },
        });

        // Make file publicly readable and get URL
        await fileRef.makePublic();
        imageUrl = `https://storage.googleapis.com/${storageBucket.name}/${storagePath}`;
        imagePath = storagePath;
      }

      // Get image dimensions (basic approach — store from client or use sharp)
      const width = parseInt(req.body.width) || 0;
      const height = parseInt(req.body.height) || 0;

      const now = admin.firestore.Timestamp.now();
      const xrayRef = firestore.collection('xrays').doc();
      const xray = {
        id: xrayRef.id,
        caseId,
        patientId,
        doctorId,
        imageUrl,
        imagePath,
        xrayType: xrayType || 'panoramic',
        width,
        height,
        status: 'uploaded' as const,
        createdAt: now,
      };

      await xrayRef.set(xray);
      res.status(201).json(xray);
    } catch (err) {
      console.error('Error uploading xray:', err);
      const message = err instanceof Error ? err.message : 'Failed to upload xray';
      res.status(500).json({ error: message });
    }
  }
);

// GET /api/xrays/corrections/export — export doctor corrections for model learning (training data)
router.get('/corrections/export', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const limit = Math.min(parseInt(String(req.query.limit), 10) || 500, 2000);

    const snap = await firestore
      .collection('corrections')
      .where('doctorId', '==', doctorId)
      .limit(limit)
      .get();

    const xrayIds = new Set<string>();
    snap.docs.forEach((d) => {
      const x = d.data().xrayId;
      if (x) xrayIds.add(x);
    });

    const examples: Array<{
      xrayId: string;
      imageUrl: string;
      width: number;
      height: number;
      teeth: Array<{ id: string; bbox: { x: number; y: number; w: number; h: number }; toothNumber: number; fdiNumber: string; arch: string }>;
    }> = [];

    for (const xrayId of xrayIds) {
      const xrayDoc = await firestore.collection('xrays').doc(xrayId).get();
      if (!xrayDoc.exists) continue;
      const xray = xrayDoc.data()!;
      if (xray.doctorId !== doctorId) continue;

      const annSnap = await firestore
        .collection('annotations')
        .where('xrayId', '==', xrayId)
        .where('doctorId', '==', doctorId)
        .get();
      const annSorted = annSnap.docs.sort(
        (a, b) => (b.data().version ?? 0) - (a.data().version ?? 0)
      );
      const annotation = annSorted[0]?.data();
      if (!annotation?.teeth?.length) continue;

      examples.push({
        xrayId,
        imageUrl: xray.imageUrl,
        width: xray.width || 0,
        height: xray.height || 0,
        teeth: (annotation.teeth as Array<{ id: string; bbox: { x: number; y: number; w: number; h: number }; toothNumber: number; fdiNumber: string; arch: string }>).map(
          (t: { id: string; bbox: { x: number; y: number; w: number; h: number }; toothNumber: number; fdiNumber: string; arch: string }) => ({
            id: t.id,
            bbox: t.bbox,
            toothNumber: t.toothNumber,
            fdiNumber: t.fdiNumber,
            arch: t.arch,
          })
        ),
      });
    }

    res.json({ examples, count: examples.length });
  } catch (err) {
    console.error('Error exporting corrections:', err);
    const message = err instanceof Error ? err.message : 'Failed to export';
    res.status(500).json({ error: message });
  }
});

// GET /api/xrays/:id — get single X-ray
router.get('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);
    const doc = await firestore.collection('xrays').doc(id).get();

    if (!doc.exists) {
      res.status(404).json({ error: 'X-ray not found' });
      return;
    }

    const xray = doc.data();
    if (xray?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    // Also fetch case and patient info
    const caseDoc = await firestore.collection('cases').doc(xray.caseId).get();
    const patientDoc = await firestore.collection('patients').doc(xray.patientId).get();

    res.json({
      ...xray,
      case: caseDoc.exists ? caseDoc.data() : null,
      patient: patientDoc.exists ? patientDoc.data() : null,
    });
  } catch (err) {
    console.error('Error getting xray:', err);
    res.status(500).json({ error: 'Failed to get xray' });
  }
});

// POST /api/xrays/:id/analyze — run AI analysis
router.post('/:id/analyze', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const id = paramStr(req.params.id);
  try {
    const doctorId = req.user!.uid;
    const xrayDoc = await firestore.collection('xrays').doc(id).get();

    if (!xrayDoc.exists) {
      res.status(404).json({ error: 'X-ray not found' });
      return;
    }

    const xray = xrayDoc.data()!;
    if (xray.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    // Update status to processing
    await firestore.collection('xrays').doc(id).update({ status: 'processing' });

    // Get image bytes: local file, Firebase Storage, or public URL fallback
    let imageBuffer: Buffer;
    try {
      if (isLocalImagePath(xray.imagePath)) {
        imageBuffer = await readLocalUpload(xray.imagePath);
      } else if (xray.imagePath) {
        const file = storageBucket.file(xray.imagePath);
        const [buf] = await file.download();
        imageBuffer = buf;
      } else {
        throw new Error('No imagePath');
      }
    } catch (storageErr) {
      // Fallback: fetch from public imageUrl
      if (!xray.imageUrl) {
        console.error('No imageUrl or imagePath for xray:', id, storageErr);
        throw new Error('Image not accessible. Re-upload the X-ray.');
      }
      const imgRes = await axios.get(xray.imageUrl, { responseType: 'arraybuffer', timeout: 30000 });
      imageBuffer = Buffer.from(imgRes.data);
    }

    // Forward to AI service
    const formData = new FormData();
    formData.append('image', imageBuffer, {
      filename: 'xray.jpg',
      contentType: 'image/jpeg',
    });

    let aiResponse;
    try {
      aiResponse = await axios.post(`${AI_SERVICE_URL}/infer`, formData, {
        headers: formData.getHeaders(),
        timeout: 60000,
      });
    } catch (aiErr) {
      const msg = axios.isAxiosError(aiErr)
        ? aiErr.code === 'ECONNREFUSED'
          ? 'AI service is not running. Start it with: npm run dev (runs client, server, and AI)'
          : aiErr.response?.data?.detail || aiErr.message
        : 'AI service unavailable';
      throw new Error(msg);
    }

    const aiResult = aiResponse.data;
    if (!aiResult?.teeth || !Array.isArray(aiResult.teeth)) {
      throw new Error('Invalid AI response. The analysis service may need to be restarted.');
    }

    // Transform AI result into annotation format (Firestore rejects nested arrays)
    const now = admin.firestore.Timestamp.now();
    const annotationRef = firestore.collection('annotations').doc();

    const toFirestoreSafe = (val: unknown): unknown => {
      if (val === undefined) return null;
      if (Array.isArray(val)) {
        if (val.length > 0 && Array.isArray(val[0])) {
          return val.map((v) => (Array.isArray(v) ? { x: v[0], y: v[1] } : v));
        }
        return val.map(toFirestoreSafe);
      }
      if (val !== null && typeof val === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(val)) {
          out[k] = toFirestoreSafe(v);
        }
        return out;
      }
      return val;
    };

    const teeth = aiResult.teeth.map((t: Record<string, unknown>) => ({
      id: String(t.id ?? ''),
      toothNumber: Number(t.tooth_number ?? 0),
      fdiNumber: String(t.fdi_number ?? ''),
      arch: String(t.arch ?? 'upper'),
      bbox: toFirestoreSafe(t.bbox) as { x: number; y: number; w: number; h: number },
      mask: t.mask_points
        ? (Array.isArray(t.mask_points)
            ? (t.mask_points as number[][]).map((p) => ({ x: p[0], y: p[1] }))
            : null)
        : null,
      confidence: Number(t.confidence ?? 0),
      conditions: Array.isArray(t.conditions) ? t.conditions : [],
      status: String(t.status ?? 'normal'),
      doctorNotes: null,
      approved: false,
    }));

    const findings = aiResult.teeth
      .filter((t: Record<string, unknown>) => (t.conditions as unknown[])?.length > 0)
      .map((t: Record<string, unknown>, i: number) => {
        const conditions = t.conditions as Array<Record<string, unknown>>;
        const cond = conditions[0];
        return {
          id: `finding_${i}`,
          type: String(cond?.type ?? ''),
          label: String(cond?.type ?? '').replace(/_/g, ' '),
          description: `${String(cond?.type ?? '').replace(/_/g, ' ')} detected on tooth #${t.tooth_number}`,
          region: toFirestoreSafe(t.bbox),
          confidence: Number(cond?.confidence ?? 0),
          severity: (cond?.severity as string) === 'severe' ? 'critical' : (cond?.severity as string) === 'moderate' ? 'warning' : 'info',
          approved: false,
        };
      });

    const crowdingRegions = (aiResult.crowding_regions || []).map((r: Record<string, unknown>) => ({
      ...r,
      points: Array.isArray(r.points)
        ? (r.points as Array<{ x: number; y: number } | number[]>).map((p) =>
            Array.isArray(p) ? { x: p[0], y: p[1] } : p
          )
        : [],
    }));

    const annotation = {
      id: annotationRef.id,
      xrayId: id,
      caseId: xray.caseId,
      doctorId,
      version: 1,
      isAIGenerated: true,
      isDoctorApproved: false,
      teeth,
      findings,
      crowdingRegions,
      heatmapData: aiResult.heatmap || [],
      processingTime: aiResult.processing_time_ms ?? 0,
      modelVersion: aiResult.model_version ?? 'mock_v1',
      createdAt: now,
    };

    await annotationRef.set(annotation);

    // Update xray status
    await firestore.collection('xrays').doc(id).update({
      status: 'analyzed',
      modelVersion: aiResult.model_version,
    });

    // Update case status
    await firestore.collection('cases').doc(xray.caseId).update({
      status: 'analyzed',
      updatedAt: now,
    });

    res.json(annotation);
  } catch (err) {
    console.error('Error analyzing xray:', err);
    // Reset status on failure
    const id = paramStr(req.params.id);
    await firestore.collection('xrays').doc(id).update({ status: 'failed' }).catch(() => {});
    const message = err instanceof Error ? err.message : 'Analysis failed';
    res.status(500).json({ error: message });
  }
});

// GET /api/xrays/:id/annotation — get annotation for X-ray
router.get('/:id/annotation', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);

    const snapshot = await firestore
      .collection('annotations')
      .where('xrayId', '==', id)
      .where('doctorId', '==', doctorId)
      .get();

    if (snapshot.empty) {
      res.status(404).json({ error: 'No annotation found' });
      return;
    }

    const sorted = snapshot.docs.sort((a, b) => (b.data().version ?? 0) - (a.data().version ?? 0));
    res.json(sorted[0].data());
  } catch (err) {
    console.error('Error getting annotation:', err);
    res.status(500).json({ error: 'Failed to get annotation' });
  }
});

// Helper: record a correction for model learning
async function recordCorrection(
  firestore: admin.firestore.Firestore,
  payload: {
    xrayId: string;
    annotationId: string;
    doctorId: string;
    caseId?: string;
    changeType: 'bbox' | 'condition_add' | 'condition_remove' | 'tooth_delete' | 'tooth_add';
    payload: unknown;
  }
): Promise<void> {
  await firestore.collection('corrections').add({
    ...payload,
    createdAt: admin.firestore.Timestamp.now(),
  });
}

// PATCH /api/xrays/:id/annotation — update annotation (notes, approvals, bbox, conditions, add/delete teeth)
router.patch('/:id/annotation', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);
    const body = req.body as {
      teeth?: Array<{
        id: string;
        doctorNotes?: string;
        approved?: boolean;
        bbox?: { x: number; y: number; w: number; h: number };
        conditions?: Array<{ type: string; confidence: number; severity?: string }>;
        _delete?: boolean;
      }>;
      teethAdd?: Array<{
        toothNumber: number;
        fdiNumber: string;
        arch: 'upper' | 'lower';
        bbox: { x: number; y: number; w: number; h: number };
        conditions?: Array<{ type: string; confidence: number; severity?: string }>;
        status?: string;
      }>;
      findings?: Array<{ id: string; approved?: boolean }>;
      isDoctorApproved?: boolean;
    };

    const snapshot = await firestore
      .collection('annotations')
      .where('xrayId', '==', id)
      .where('doctorId', '==', doctorId)
      .get();

    if (snapshot.empty) {
      res.status(404).json({ error: 'No annotation found' });
      return;
    }

    const sorted = snapshot.docs.sort((a, b) => (b.data().version ?? 0) - (a.data().version ?? 0));
    const docRef = sorted[0].ref;
    const current = sorted[0].data();
    const annotationId = docRef.id;
    const now = admin.firestore.Timestamp.now();

    let teeth = [...(current.teeth || [])];

    if (body.teeth) {
      for (const update of body.teeth) {
        if (update._delete) {
          const idx = teeth.findIndex((t: { id: string }) => t.id === update.id);
          if (idx >= 0) {
            await recordCorrection(firestore, {
              xrayId: id,
              annotationId,
              doctorId,
              caseId: current.caseId,
              changeType: 'tooth_delete',
              payload: { toothId: update.id, tooth: teeth[idx] },
            });
            teeth.splice(idx, 1);
          }
          continue;
        }
        const idx = teeth.findIndex((t: { id: string }) => t.id === update.id);
        if (idx >= 0) {
          const prev = teeth[idx];
          if (update.doctorNotes !== undefined) teeth[idx] = { ...teeth[idx], doctorNotes: update.doctorNotes };
          if (update.approved !== undefined) teeth[idx] = { ...teeth[idx], approved: update.approved };
          if (update.bbox !== undefined) {
            await recordCorrection(firestore, {
              xrayId: id,
              annotationId,
              doctorId,
              caseId: current.caseId,
              changeType: 'bbox',
              payload: { toothId: update.id, previousBbox: prev.bbox, newBbox: update.bbox },
            });
            teeth[idx] = { ...teeth[idx], bbox: update.bbox };
          }
          if (update.conditions !== undefined) {
            const prevCond = (prev.conditions || []).map((c: { type: string }) => c.type);
            const newCond = update.conditions.map((c) => c.type);
            const added = newCond.filter((t: string) => !prevCond.includes(t));
            const removed = prevCond.filter((t: string) => !newCond.includes(t));
            if (added.length) {
              await recordCorrection(firestore, {
                xrayId: id,
                annotationId,
                doctorId,
                caseId: current.caseId,
                changeType: 'condition_add',
                payload: { toothId: update.id, conditions: update.conditions.filter((c) => added.includes(c.type)) },
              });
            }
            if (removed.length) {
              await recordCorrection(firestore, {
                xrayId: id,
                annotationId,
                doctorId,
                caseId: current.caseId,
                changeType: 'condition_remove',
                payload: { toothId: update.id, types: removed },
              });
            }
            teeth[idx] = { ...teeth[idx], conditions: update.conditions };
          }
        }
      }
    }

    if (body.teethAdd && body.teethAdd.length > 0) {
      for (const add of body.teethAdd) {
        const newId = `tooth_manual_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const newTooth = {
          id: newId,
          toothNumber: add.toothNumber,
          fdiNumber: add.fdiNumber,
          arch: add.arch,
          bbox: add.bbox,
          confidence: 1,
          conditions: add.conditions || [],
          status: (add.status as 'normal' | 'concern' | 'missing' | 'impacted') || 'normal',
          doctorNotes: null,
          approved: false,
        };
        teeth.push(newTooth);
        await recordCorrection(firestore, {
          xrayId: id,
          annotationId,
          doctorId,
          caseId: current.caseId,
          changeType: 'tooth_add',
          payload: newTooth,
        });
      }
    }

    const findings = [...(current.findings || [])];
    if (body.findings) {
      for (const update of body.findings) {
        const idx = findings.findIndex((f: { id: string }) => f.id === update.id);
        if (idx >= 0 && update.approved !== undefined) {
          findings[idx] = { ...findings[idx], approved: update.approved };
        }
      }
    }

    const isDoctorApproved = body.isDoctorApproved ?? current.isDoctorApproved;
    const newlyApproved = isDoctorApproved && !current.isDoctorApproved;

    await docRef.update({
      teeth,
      findings,
      isDoctorApproved,
      editedAt: now,
    });

    if (isDoctorApproved && current.caseId) {
      await firestore.collection('cases').doc(current.caseId).update({
        status: 'reviewed',
        updatedAt: now,
      });
    }

    if (newlyApproved) {
      await firestore.collection('training_queue').add({
        annotationId,
        xrayId: id,
        doctorId,
        caseId: current.caseId,
        status: 'pending',
        createdAt: now,
      });
      const aiUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
      axios
        .post(`${aiUrl}/train/queue`, {
          annotationId,
          xrayId: id,
          doctorId,
        }, { timeout: 5000 })
        .catch((err) => console.warn('AI training queue notify failed:', err?.message));
    }

    const allTeethApproved = teeth.length > 0 && teeth.every((t: { approved?: boolean }) => t.approved === true);
    if (allTeethApproved) {
      const annSnap = await firestore
        .collection('annotations')
        .where('doctorId', '==', doctorId)
        .limit(200)
        .get();
      let approvedCount = 0;
      for (const d of annSnap.docs) {
        const annTeeth = d.data().teeth || [];
        if (annTeeth.length > 0 && annTeeth.every((t: { approved?: boolean }) => t.approved === true)) {
          approvedCount++;
        }
      }
      if (approvedCount >= 5) {
        const aiUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
        axios
          .post(`${aiUrl}/train/run`, { doctorId }, { timeout: 10000 })
          .catch((err) => console.warn('AI train/run failed:', err?.message));
      }
    }

    const updated = { ...current, teeth, findings, isDoctorApproved, editedAt: now };
    res.json(updated);
  } catch (err) {
    console.error('Error updating annotation:', err);
    const message = err instanceof Error ? err.message : 'Failed to update annotation';
    res.status(500).json({ error: message });
  }
});

// GET /api/xrays/:id/export — generate and download PDF report
router.get('/:id/export', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);

    const xrayDoc = await firestore.collection('xrays').doc(id).get();
    if (!xrayDoc.exists) {
      res.status(404).json({ error: 'X-ray not found' });
      return;
    }

    const xray = xrayDoc.data()!;
    if (xray.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const annSnapshot = await firestore
      .collection('annotations')
      .where('xrayId', '==', id)
      .where('doctorId', '==', doctorId)
      .get();

    if (annSnapshot.empty) {
      res.status(400).json({ error: 'No annotation found. Run AI analysis first.' });
      return;
    }

    const annotationDoc = annSnapshot.docs
      .sort((a, b) => (b.data().version ?? 0) - (a.data().version ?? 0))[0];
    const annotation = annotationDoc.data();
    const caseDoc = await firestore.collection('cases').doc(xray.caseId).get();
    const patientDoc = await firestore.collection('patients').doc(xray.patientId).get();
    const doctorDoc = await firestore.collection('doctors').doc(doctorId).get();

    const caseData = caseDoc.exists ? caseDoc.data() : null;
    const patientData = patientDoc.exists ? patientDoc.data() : null;
    const doctorData = doctorDoc.exists ? doctorDoc.data() : null;

    const patientName = (patientData?.name as string) || 'Unknown Patient';
    const caseTitle = (caseData?.title as string) || 'Unknown Case';
    const doctorName = (doctorData?.name as string) || 'Doctor';
    const clinicName = (doctorData?.clinic as string) || 'Clinic';

    let imageBuffer: Buffer;
    try {
      if (xray.imagePath) {
        try {
          const file = storageBucket.file(xray.imagePath);
          const [buf] = await file.download();
          imageBuffer = buf;
        } catch {
          if (xray.imageUrl) {
            const imgRes = await axios.get(xray.imageUrl, { responseType: 'arraybuffer', timeout: 30000 });
            imageBuffer = Buffer.from(imgRes.data);
          } else throw new Error('Could not load image');
        }
      } else if (xray.imageUrl) {
        const imgRes = await axios.get(xray.imageUrl, { responseType: 'arraybuffer', timeout: 30000 });
        imageBuffer = Buffer.from(imgRes.data);
      } else {
        throw new Error('No image available for this X-ray.');
      }
    } catch (imgErr) {
      const msg = imgErr instanceof Error ? imgErr.message : 'Could not load X-ray image.';
      throw new Error(msg);
    }

    if (!imageBuffer || imageBuffer.length < 100) {
      throw new Error('Image data is empty or invalid.');
    }

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));

    doc.fontSize(18).font('Helvetica-Bold').text('Dental X-Ray Analysis Report', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica').text(clinicName, { align: 'center' });
    doc.moveDown(1.5);

    doc.fontSize(11).font('Helvetica-Bold').text('Patient Information');
    doc.font('Helvetica').fontSize(10);
    doc.text(`Name: ${patientName}`);
    doc.text(`Case: ${caseTitle}`);
    doc.text(`X-Ray Type: ${String(xray.xrayType).charAt(0).toUpperCase() + String(xray.xrayType).slice(1)}`);
    doc.moveDown(1);

    const imgWidth = 400;
    const w = Number(xray.width) || 400;
    const h = Number(xray.height) || 300;
    const imgHeight = Math.min(250, Math.max(50, (h / (w || 1)) * imgWidth));
    doc.fontSize(11).font('Helvetica-Bold').text('X-Ray Image');
    doc.moveDown(0.5);
    try {
      doc.image(imageBuffer, 50, doc.y, { width: imgWidth, height: imgHeight });
    } catch {
      doc.font('Helvetica').fontSize(10).fillColor('#666666').text('[Image could not be embedded]');
      doc.fillColor('#000000');
    }
    doc.y += imgHeight + 20;

    doc.fontSize(11).font('Helvetica-Bold').text('Findings');
    doc.moveDown(0.5);
    doc.font('Helvetica').fontSize(10);

    const teeth = annotation.teeth || [];
    const teethWithConditions = teeth.filter((t: { conditions?: unknown[] }) => (t.conditions || []).length > 0);
    if (teethWithConditions.length > 0) {
      teethWithConditions.forEach((tooth: { toothNumber: number; fdiNumber: string; conditions?: Array<{ type?: string; confidence?: number }>; doctorNotes?: string; approved: boolean }) => {
        const conds = (tooth.conditions || []).map((c) => `${String(c?.type ?? '').replace(/_/g, ' ')} (${((c?.confidence ?? 0) * 100).toFixed(0)}%)`).join(', ');
        doc.text(`Tooth #${tooth.toothNumber} (FDI: ${tooth.fdiNumber}): ${conds}`);
        if (tooth.doctorNotes) doc.text(`  Notes: ${tooth.doctorNotes}`).fontSize(9);
        doc.fontSize(10).text(`  Approved: ${tooth.approved ? 'Yes' : 'No'}`);
        doc.moveDown(0.3);
      });
    } else {
      doc.text('No conditions detected.');
    }

    doc.moveDown(0.5);
    const crowdingRegions = annotation.crowdingRegions || [];
    if (crowdingRegions.length > 0) {
      doc.fontSize(11).font('Helvetica-Bold').text('Crowding');
      doc.font('Helvetica').fontSize(10);
      crowdingRegions.forEach((r: { label?: string; arch?: string; score?: number }) => {
        doc.text(`${r.label ?? 'Region'} (${r.arch ?? 'unknown'} arch, score: ${((r.score ?? 0) * 10).toFixed(1)}/10)`);
      });
      doc.moveDown(0.5);
    }

    doc.fontSize(9).fillColor('#666666');
    doc.text(`Report generated: ${new Date().toLocaleString()}`, 50, doc.page.height - 80);
    doc.text(`Reviewed by: ${doctorName}`, 50, doc.page.height - 65);

    doc.end();

    await new Promise<void>((resolve, reject) => {
      doc.on('end', () => resolve());
      doc.on('error', reject);
    });

    const pdfBuffer = Buffer.concat(chunks);

    const now = admin.firestore.Timestamp.now();
    await firestore.collection('cases').doc(xray.caseId).update({
      status: 'exported',
      updatedAt: now,
    });

    const filename = `dental-report-${patientName.replace(/\s+/g, '-')}-${Date.now()}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('Error exporting report:', err);
    const message = err instanceof Error ? err.message : 'Export failed';
    res.status(500).json({ error: message });
  }
});

export default router;

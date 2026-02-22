import { Router, Request, Response } from 'express';
import { firestore } from '../services/firebase';

const router = Router();
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || process.env.TRAINING_API_KEY;

function checkInternalKey(req: Request, res: Response, next: () => void): void {
  const key = req.headers['x-internal-key'] || req.headers['x-training-key'];
  if (!INTERNAL_API_KEY || key !== INTERNAL_API_KEY) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

router.use(checkInternalKey);

// GET /api/internal/training-export/:annotationId — get one approved annotation + xray for training (no user auth)
router.get('/training-export/:annotationId', async (req: Request, res: Response): Promise<void> => {
  try {
    const annotationId = req.params.annotationId as string;
    const annDoc = await firestore.collection('annotations').doc(annotationId).get();
    if (!annDoc.exists) {
      res.status(404).json({ error: 'Annotation not found' });
      return;
    }
    const annotation = annDoc.data()!;
    const teeth = annotation.teeth || [];
    const allTeethApproved = teeth.length > 0 && teeth.every((t: { approved?: boolean }) => t.approved === true);
    if (!annotation.isDoctorApproved && !allTeethApproved) {
      res.status(400).json({ error: 'Annotation not approved' });
      return;
    }
    const xrayId = annotation.xrayId as string;
    const xrayDoc = await firestore.collection('xrays').doc(xrayId).get();
    if (!xrayDoc.exists) {
      res.status(404).json({ error: 'X-ray not found' });
      return;
    }
    const xray = xrayDoc.data()!;
    res.json({
      annotationId,
      xrayId,
      imageUrl: xray.imageUrl,
      width: xray.width || 0,
      height: xray.height || 0,
      teeth: (annotation.teeth || []).map((t: { id: string; bbox: { x: number; y: number; w: number; h: number }; toothNumber: number; fdiNumber: string; arch: string }) => ({
        id: t.id,
        bbox: t.bbox,
        toothNumber: t.toothNumber,
        fdiNumber: t.fdiNumber,
        arch: t.arch,
      })),
    });
  } catch (err) {
    console.error('Error exporting for training:', err);
    res.status(500).json({ error: 'Export failed' });
  }
});

// GET /api/internal/approved-annotations?doctorId= — list annotations (id + xrayId) where all teeth are approved (for full retrain)
router.get('/approved-annotations', async (req: Request, res: Response): Promise<void> => {
  try {
    const doctorId = req.query.doctorId as string;
    if (!doctorId) {
      res.status(400).json({ error: 'doctorId required' });
      return;
    }
    const limit = Math.min(parseInt(String(req.query.limit), 10) || 100, 100);
    const snap = await firestore
      .collection('annotations')
      .where('doctorId', '==', doctorId)
      .limit(500)
      .get();

    const annotations: Array<{ annotationId: string; xrayId: string }> = [];
    for (const doc of snap.docs) {
      const data = doc.data();
      const teeth = data.teeth || [];
      if (teeth.length > 0 && teeth.every((t: { approved?: boolean }) => t.approved === true) && data.xrayId) {
        annotations.push({ annotationId: doc.id, xrayId: data.xrayId as string });
        if (annotations.length >= limit) break;
      }
    }
    res.json({ annotations });
  } catch (err) {
    console.error('Error listing approved annotations:', err);
    res.status(500).json({ error: 'List failed' });
  }
});

export default router;

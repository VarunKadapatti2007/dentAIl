import { Router, Response } from 'express';
import { firestore } from '../services/firebase';
import { AuthenticatedRequest } from '../types';
import admin from 'firebase-admin';

const router = Router();

function paramStr(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

// POST /api/cases — create case
router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const { patientId, title, notes } = req.body;

    if (!patientId || !title) {
      res.status(400).json({ error: 'Missing required fields: patientId, title' });
      return;
    }

    // Verify patient belongs to doctor
    const patientDoc = await firestore.collection('patients').doc(patientId).get();
    if (!patientDoc.exists || patientDoc.data()?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Patient not found or access denied' });
      return;
    }

    const now = admin.firestore.Timestamp.now();
    const caseRef = firestore.collection('cases').doc();
    const caseData = {
      id: caseRef.id,
      patientId,
      doctorId,
      title,
      notes: notes || null,
      status: 'pending' as const,
      createdAt: now,
      updatedAt: now,
    };

    await caseRef.set(caseData);
    res.status(201).json(caseData);
  } catch (err) {
    console.error('Error creating case:', err);
    res.status(500).json({ error: 'Failed to create case' });
  }
});

// GET /api/cases — list cases for doctor
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const patientId = req.query.patientId as string | undefined;

    let snapshot = await firestore.collection('cases').where('doctorId', '==', doctorId).get();

    let cases = snapshot.docs.map((doc) => doc.data());
    if (patientId) {
      cases = cases.filter((c) => c.patientId === patientId);
    }
    cases.sort((a, b) => {
      const aT = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      const bT = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      return bT - aT;
    });
    res.json(cases);
  } catch (err) {
    console.error('Error listing cases:', err);
    res.status(500).json({ error: 'Failed to list cases' });
  }
});

// GET /api/cases/:id — get case with patient info
router.get('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);
    const doc = await firestore.collection('cases').doc(id).get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const caseData = doc.data();
    if (caseData?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    // Get patient info
    const patientDoc = await firestore.collection('patients').doc(caseData.patientId).get();
    const patient = patientDoc.exists ? patientDoc.data() : null;

    res.json({ ...caseData, patient });
  } catch (err) {
    console.error('Error getting case:', err);
    res.status(500).json({ error: 'Failed to get case' });
  }
});

// PUT /api/cases/:id — update case
router.put('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);
    const docRef = firestore.collection('cases').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    if (doc.data()?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const { title, notes, status } = req.body;
    const updates: Record<string, unknown> = {
      updatedAt: admin.firestore.Timestamp.now(),
    };

    if (title !== undefined) updates.title = title;
    if (notes !== undefined) updates.notes = notes;
    if (status !== undefined) updates.status = status;

    await docRef.update(updates);
    const updated = await docRef.get();
    res.json(updated.data());
  } catch (err) {
    console.error('Error updating case:', err);
    res.status(500).json({ error: 'Failed to update case' });
  }
});

// GET /api/cases/:id/xrays — list X-rays in case
router.get('/:id/xrays', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);

    // Verify case belongs to doctor
    const caseDoc = await firestore.collection('cases').doc(id).get();
    if (!caseDoc.exists || caseDoc.data()?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Case not found or access denied' });
      return;
    }

    const snapshot = await firestore
      .collection('xrays')
      .where('caseId', '==', id)
      .where('doctorId', '==', doctorId)
      .get();

    const xrays = snapshot.docs
      .map((doc) => doc.data())
      .sort((a, b) => {
        const aT = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const bT = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return bT - aT;
      });
    res.json(xrays);
  } catch (err) {
    console.error('Error listing xrays:', err);
    res.status(500).json({ error: 'Failed to list xrays' });
  }
});

export default router;

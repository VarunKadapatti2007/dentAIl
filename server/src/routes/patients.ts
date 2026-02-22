import { Router, Response } from 'express';
import { firestore } from '../services/firebase';
import { AuthenticatedRequest } from '../types';
import admin from 'firebase-admin';

const router = Router();

function paramStr(val: string | string[]): string {
  return Array.isArray(val) ? val[0] : val;
}

// POST /api/patients — create patient
router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const { name, dob, age, gender, phone, email, medicalHistory } = req.body;

    if (!name || !dob || age === undefined || !gender || !phone) {
      res.status(400).json({ error: 'Missing required fields: name, dob, age, gender, phone' });
      return;
    }

    const now = admin.firestore.Timestamp.now();
    const patientRef = firestore.collection('patients').doc();
    const patient = {
      id: patientRef.id,
      doctorId,
      name,
      dob,
      age: Number(age),
      gender,
      phone,
      email: email || null,
      medicalHistory: medicalHistory || null,
      deleted: false,
      createdAt: now,
      updatedAt: now,
    };

    await patientRef.set(patient);
    res.status(201).json(patient);
  } catch (err) {
    console.error('Error creating patient:', err);
    res.status(500).json({ error: 'Failed to create patient' });
  }
});

// GET /api/patients — list all patients for doctor
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const snapshot = await firestore
      .collection('patients')
      .where('doctorId', '==', doctorId)
      .get();

    const patients = snapshot.docs
      .map((doc) => doc.data())
      .filter((p) => !p.deleted)
      .sort((a, b) => {
        const aT = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const bT = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return bT - aT;
      });
    res.json(patients);
  } catch (err) {
    console.error('Error listing patients:', err);
    res.status(500).json({ error: 'Failed to list patients' });
  }
});

// GET /api/patients/:id/xrays — list all xrays for patient (across their cases)
router.get('/:id/xrays', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const patientId = paramStr(req.params.id);

    const patientDoc = await firestore.collection('patients').doc(patientId).get();
    if (!patientDoc.exists || patientDoc.data()?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Patient not found or access denied' });
      return;
    }

    const casesSnap = await firestore
      .collection('cases')
      .where('patientId', '==', patientId)
      .where('doctorId', '==', doctorId)
      .get();

    const caseIds = new Set(casesSnap.docs.map((d) => d.id));
    const caseMap = Object.fromEntries(casesSnap.docs.map((d) => [d.id, d.data()]));

    if (caseIds.size === 0) {
      res.json([]);
      return;
    }

    const xraysSnap = await firestore.collection('xrays').where('doctorId', '==', doctorId).get();

    const xrayItems = xraysSnap.docs
      .filter((doc) => caseIds.has(doc.data().caseId))
      .map((doc) => {
        const data = doc.data();
        return { ...data, caseTitle: caseMap[data.caseId]?.title || 'Unknown Case' } as Record<string, unknown>;
      });
    xrayItems.sort((a, b) => {
      const aT = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      const bT = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
      return bT - aT;
    });
    const xrays = xrayItems.slice(0, 50);

    res.json(xrays);
  } catch (err) {
    console.error('Error listing patient xrays:', err);
    res.status(500).json({ error: 'Failed to list xrays' });
  }
});

// GET /api/patients/:id — get single patient
router.get('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);
    const doc = await firestore.collection('patients').doc(id).get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const patient = doc.data();
    if (patient?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    res.json(patient);
  } catch (err) {
    console.error('Error getting patient:', err);
    res.status(500).json({ error: 'Failed to get patient' });
  }
});

// PUT /api/patients/:id — update patient
router.put('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);
    const docRef = firestore.collection('patients').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    if (doc.data()?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const { name, dob, age, gender, phone, email, medicalHistory } = req.body;
    const updates: Record<string, unknown> = {
      updatedAt: admin.firestore.Timestamp.now(),
    };

    if (name !== undefined) updates.name = name;
    if (dob !== undefined) updates.dob = dob;
    if (age !== undefined) updates.age = Number(age);
    if (gender !== undefined) updates.gender = gender;
    if (phone !== undefined) updates.phone = phone;
    if (email !== undefined) updates.email = email;
    if (medicalHistory !== undefined) updates.medicalHistory = medicalHistory;

    await docRef.update(updates);
    const updated = await docRef.get();
    res.json(updated.data());
  } catch (err) {
    console.error('Error updating patient:', err);
    res.status(500).json({ error: 'Failed to update patient' });
  }
});

// DELETE /api/patients/:id — soft delete
router.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const doctorId = req.user!.uid;
    const id = paramStr(req.params.id);
    const docRef = firestore.collection('patients').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    if (doc.data()?.doctorId !== doctorId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    await docRef.update({
      deleted: true,
      updatedAt: admin.firestore.Timestamp.now(),
    });
    res.json({ message: 'Patient deleted' });
  } catch (err) {
    console.error('Error deleting patient:', err);
    res.status(500).json({ error: 'Failed to delete patient' });
  }
});

export default router;

import { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
  };
}

export interface Doctor {
  uid: string;
  name: string;
  email: string;
  clinic: string;
  specialty: string;
  createdAt: FirebaseFirestore.Timestamp;
}

export interface Patient {
  id: string;
  doctorId: string;
  name: string;
  dob: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  phone: string;
  email?: string;
  medicalHistory?: string;
  deleted?: boolean;
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

export interface Case {
  id: string;
  patientId: string;
  doctorId: string;
  title: string;
  notes?: string;
  status: 'pending' | 'analyzed' | 'reviewed' | 'exported';
  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}

export interface XRay {
  id: string;
  caseId: string;
  patientId: string;
  doctorId: string;
  imageUrl: string;
  imagePath: string;
  xrayType: 'panoramic' | 'periapical' | 'bitewing' | 'cephalometric';
  width: number;
  height: number;
  status: 'uploaded' | 'processing' | 'analyzed' | 'failed';
  modelVersion?: string;
  createdAt: FirebaseFirestore.Timestamp;
}

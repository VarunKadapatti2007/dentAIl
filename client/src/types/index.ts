import { Timestamp } from 'firebase/firestore';

export interface Doctor {
  uid: string;
  name: string;
  email: string;
  clinic: string;
  specialty: string;
  createdAt?: Timestamp | { seconds?: number; nanoseconds?: number };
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
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Case {
  id: string;
  patientId: string;
  doctorId: string;
  title: string;
  notes?: string;
  status: 'pending' | 'analyzed' | 'reviewed' | 'exported';
  createdAt: Timestamp;
  updatedAt: Timestamp;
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
  createdAt: Timestamp;
}

export interface Annotation {
  id: string;
  xrayId: string;
  caseId: string;
  doctorId: string;
  version: number;
  isAIGenerated: boolean;
  isDoctorApproved: boolean;
  teeth: ToothAnnotation[];
  findings: Finding[];
  crowdingRegions: CrowdingRegion[];
  heatmapData?: HeatmapPoint[];
  processingTime?: number;
  createdAt: Timestamp;
  editedAt?: Timestamp;
}

export interface ToothAnnotation {
  id: string;
  toothNumber: number;
  fdiNumber: string;
  arch: 'upper' | 'lower';
  bbox: { x: number; y: number; w: number; h: number };
  mask?: number[][] | { x: number; y: number }[];
  confidence: number;
  conditions: ToothCondition[];
  status: 'normal' | 'concern' | 'missing' | 'impacted';
  doctorNotes?: string;
  approved: boolean;
}

export interface ToothCondition {
  type: 'root_canal' | 'implant' | 'crown' | 'filling' | 'caries' | 'lesion' | 'impacted' | 'deep_caries' | 'periapical_lesion';
  confidence: number;
  severity?: 'mild' | 'moderate' | 'severe';
}

export interface Finding {
  id: string;
  type: string;
  label: string;
  description: string;
  region: { x: number; y: number; w: number; h: number };
  confidence: number;
  severity: 'info' | 'warning' | 'critical';
  approved: boolean;
}

export interface CrowdingRegion {
  id: string;
  points: { x: number; y: number }[];
  score: number;
  arch: 'upper' | 'lower';
  label: string;
}

export interface HeatmapPoint {
  x: number;
  y: number;
  value: number;
}

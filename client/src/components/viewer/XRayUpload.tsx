import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, X, Image, AlertCircle } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import api from '../../lib/axios';
import { toast } from '../ui/Toast';
import { cn } from '../../lib/utils';

interface XRayUploadProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  caseId: string;
  patientId: string;
}

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_SIZE = 20 * 1024 * 1024; // 20MB

type XRayType = 'panoramic' | 'periapical' | 'bitewing' | 'cephalometric';

export function XRayUpload({ open, onOpenChange, caseId, patientId }: XRayUploadProps) {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [xrayType, setXrayType] = useState<XRayType>('panoramic');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const validateFile = useCallback((file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Invalid file type. Only PNG, JPG, and JPEG are allowed.';
    }
    if (file.size > MAX_SIZE) {
      return 'File too large. Maximum size is 20MB.';
    }
    return null;
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      const err = validateFile(file);
      if (err) {
        setError(err);
        return;
      }
      setError(null);
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreview(url);
    },
    [validateFile]
  );

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFile(e.dataTransfer.files[0]);
      }
    },
    [handleFile]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
        handleFile(e.target.files[0]);
      }
    },
    [handleFile]
  );

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setProgress(0);

    // Get image dimensions
    const img = new window.Image();
    const dimensionPromise = new Promise<{ width: number; height: number }>((resolve) => {
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({ width: 0, height: 0 });
    });
    img.src = URL.createObjectURL(selectedFile);
    const dimensions = await dimensionPromise;

    const formData = new FormData();
    formData.append('image', selectedFile);
    formData.append('caseId', caseId);
    formData.append('patientId', patientId);
    formData.append('xrayType', xrayType);
    formData.append('width', String(dimensions.width));
    formData.append('height', String(dimensions.height));

    try {
      const res = await api.post('/api/xrays/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (e.total) {
            setProgress(Math.round((e.loaded * 100) / e.total));
          }
        },
      });

      toast({ title: 'X-ray uploaded', description: 'Opening viewer...', variant: 'success' });
      cleanup();
      onOpenChange(false);
      navigate(`/viewer/${res.data.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setError(message);
      toast({ title: 'Upload failed', description: message, variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const cleanup = () => {
    if (preview) URL.revokeObjectURL(preview);
    setSelectedFile(null);
    setPreview(null);
    setProgress(0);
    setError(null);
  };

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) cleanup();
    onOpenChange(isOpen);
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-bg-secondary border border-gray-600/50 rounded-xl w-full max-w-xl p-8 z-50 focus:outline-none" aria-describedby={undefined}>
          <div className="flex items-center justify-between mb-6">
            <Dialog.Title className="font-heading text-lg font-bold text-text-primary text-center">
              Upload X-Ray
            </Dialog.Title>
            <Dialog.Close
              className="text-text-muted hover:text-text-primary transition-colors duration-150"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          {!selectedFile ? (
            // Drag and drop zone
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors duration-150',
                dragActive
                  ? 'border-accent-teal bg-accent-teal/5'
                  : 'border-gray-600/50 hover:border-text-muted'
              )}
            >
              <Upload
                className={cn(
                  'w-10 h-10 mb-4',
                  dragActive ? 'text-accent-teal' : 'text-text-muted'
                )}
              />
              <p className="text-text-primary text-sm font-bold mb-1 text-center">
                Drop X-ray here or click to browse
              </p>
              <p className="text-text-muted text-xs font-medium text-center">
                PNG, JPG, JPEG up to 20MB
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg"
                onChange={handleInputChange}
                className="hidden"
              />
            </div>
          ) : (
            // Preview
            <div className="space-y-4">
              <div className="relative rounded-xl overflow-hidden bg-bg-primary border border-gray-600/50">
                <img
                  src={preview || ''}
                  alt="X-ray preview"
                  className="w-full h-48 object-contain"
                />
                <button
                  onClick={cleanup}
                  className="absolute top-2 right-2 p-1 bg-bg-card/80 rounded-full text-text-muted hover:text-text-primary transition-colors duration-150"
                  aria-label="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <Image className="w-4 h-4 text-text-muted" />
                <span className="text-text-secondary truncate flex-1">
                  {selectedFile.name}
                </span>
                <span className="text-text-muted">
                  {(selectedFile.size / 1024 / 1024).toFixed(1)} MB
                </span>
              </div>

              {/* X-ray type selector */}
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1.5">
                  X-Ray Type
                </label>
                <select
                  value={xrayType}
                  onChange={(e) => setXrayType(e.target.value as XRayType)}
                  className="w-full px-3 py-2.5 bg-bg-card border border-gray-600/50 rounded-xl text-text-primary text-sm focus:outline-none focus:border-accent-teal focus:ring-1 focus:ring-accent-teal/30 transition-colors duration-150 appearance-none"
                >
                  <option value="panoramic" className="bg-bg-card">Panoramic</option>
                  <option value="periapical" className="bg-bg-card">Periapical</option>
                  <option value="bitewing" className="bg-bg-card">Bitewing</option>
                  <option value="cephalometric" className="bg-bg-card">Cephalometric</option>
                </select>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 mt-4 p-3 bg-accent-red/10 border border-accent-red/20 rounded-xl">
              <AlertCircle className="w-4 h-4 text-accent-red flex-shrink-0" />
              <p className="text-accent-red text-xs">{error}</p>
            </div>
          )}

          {/* Progress bar */}
          {uploading && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-text-muted mb-1">
                <span>Uploading...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 bg-bg-card rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent-teal rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Actions */}
          {selectedFile && !uploading && (
            <div className="flex gap-3 mt-6">
              <button
                onClick={cleanup}
                className="flex-1 py-2.5 border border-gray-600/50 text-text-secondary rounded-xl text-sm font-medium hover:bg-bg-card transition-colors duration-150"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-accent-teal text-black font-bold text-sm rounded-xl hover:opacity-90 transition-opacity duration-150"
              >
                <Upload className="w-4 h-4" />
                Upload & Open Viewer
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

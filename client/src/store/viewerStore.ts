import { create } from 'zustand';
import type { XRay, Annotation } from '../types';

interface LayerVisibility {
  teeth: boolean;
  rootCanal: boolean;
  restorations: boolean;
  crowding: boolean;
  heatmap: boolean;
}

interface DisplaySettings {
  opacity: number;
  showLabels: boolean;
  brightness: number;
  contrast: number;
}

interface Transform {
  x: number;
  y: number;
  scale: number;
}

export interface PendingNewToothBbox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ViewerStore {
  xray: XRay | null;
  annotation: Annotation | null;
  analyzing: boolean;
  selectedToothId: string | null;
  hoveredToothId: string | null;
  addToothMode: boolean;
  pendingNewToothBbox: PendingNewToothBbox | null;
  layers: LayerVisibility;
  displaySettings: DisplaySettings;
  transform: Transform;
  setXRay: (xray: XRay) => void;
  setAnnotation: (ann: Annotation | null) => void;
  setAnalyzing: (v: boolean) => void;
  setSelectedTooth: (id: string | null) => void;
  setHoveredTooth: (id: string | null) => void;
  setAddToothMode: (v: boolean) => void;
  setPendingNewToothBbox: (box: PendingNewToothBbox | null) => void;
  toggleLayer: (layer: keyof LayerVisibility) => void;
  setTransform: (t: Transform) => void;
  setDisplaySetting: <K extends keyof DisplaySettings>(key: K, value: DisplaySettings[K]) => void;
  resetView: () => void;
}

const defaultTransform: Transform = { x: 0, y: 0, scale: 1 };

const defaultLayers: LayerVisibility = {
  teeth: true,
  rootCanal: true,
  restorations: true,
  crowding: true,
  heatmap: false,
};

const defaultDisplay: DisplaySettings = {
  opacity: 80,
  showLabels: true,
  brightness: 100,
  contrast: 100,
};

export const useViewerStore = create<ViewerStore>((set) => ({
  xray: null,
  annotation: null,
  analyzing: false,
  selectedToothId: null,
  hoveredToothId: null,
  addToothMode: false,
  pendingNewToothBbox: null,
  layers: { ...defaultLayers },
  displaySettings: { ...defaultDisplay },
  transform: { ...defaultTransform },

  setXRay: (xray) => set({ xray }),
  setAnnotation: (ann) => set({ annotation: ann }),
  setAnalyzing: (v) => set({ analyzing: v }),
  setSelectedTooth: (id) => set({ selectedToothId: id }),
  setHoveredTooth: (id) => set({ hoveredToothId: id }),
  setAddToothMode: (v) => set((s) => ({ addToothMode: v, ...(v ? {} : { pendingNewToothBbox: null }) })),
  setPendingNewToothBbox: (box) => set({ pendingNewToothBbox: box }),

  toggleLayer: (layer) =>
    set((state) => ({
      layers: { ...state.layers, [layer]: !state.layers[layer] },
    })),

  setTransform: (t) => set({ transform: t }),

  setDisplaySetting: (key, value) =>
    set((state) => ({
      displaySettings: { ...state.displaySettings, [key]: value },
    })),

  resetView: () =>
    set({
      transform: { ...defaultTransform },
      selectedToothId: null,
      hoveredToothId: null,
    }),
}));

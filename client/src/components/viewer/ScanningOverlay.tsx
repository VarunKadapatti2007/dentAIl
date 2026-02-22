import { useState, useEffect } from 'react';
import { cn } from '../../lib/utils';

const steps = [
  'Detecting teeth...',
  'Segmenting regions...',
  'Numbering teeth...',
  'Analyzing conditions...',
  'Generating heatmap...',
];

export function ScanningOverlay() {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 1800);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
      {/* Sweep line */}
      <div
        className="absolute left-0 right-0 h-0.5 bg-accent-teal shadow-[0_0_15px_3px_rgba(204,255,0,0.5)]"
        style={{
          animation: 'sweepLine 2.5s ease-in-out infinite',
        }}
      />

      {/* Info overlay */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div className="bg-bg-card/90 backdrop-blur-sm border border-accent-teal/30 rounded-xl px-6 py-4 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-2 h-2 rounded-full bg-accent-teal animate-pulse" />
            <span className="text-accent-teal text-sm font-bold">Analyzing X-Ray</span>
          </div>
          <div className="space-y-1.5">
            {steps.map((step, i) => (
              <div key={step} className="flex items-center gap-2 text-xs">
                {i < currentStep ? (
                  <span className="text-accent-teal">&#10003;</span>
                ) : i === currentStep ? (
                  <span className="w-3 h-3 border-2 border-accent-teal/30 border-t-accent-teal rounded-full animate-spin" />
                ) : (
                  <span className="w-3 h-3 rounded-full border border-gray-600/50" />
                )}
                <span className={cn(i <= currentStep ? 'text-text-primary font-medium' : 'text-text-muted')}>
                  {step}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes sweepLine {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }
      `}</style>
    </div>
  );
}

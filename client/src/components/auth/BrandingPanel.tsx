export function BrandingPanel() {
  return (
    <div className="hidden lg:flex flex-col items-center justify-center bg-bg-secondary relative overflow-hidden">
      {/* Animated concentric rings */}
      <div className="relative w-64 h-64 flex items-center justify-center">
        <div className="absolute w-64 h-64 rounded-full border border-accent-teal/20 animate-pulse-ring" />
        <div className="absolute w-52 h-52 rounded-full border border-accent-teal/25 animate-pulse-ring-delay-1" />
        <div className="absolute w-40 h-40 rounded-full border border-accent-teal/30 animate-pulse-ring-delay-2" />
        <div className="absolute w-28 h-28 rounded-full border border-accent-teal/40 animate-pulse-ring-delay-3" />
        <div className="absolute w-16 h-16 rounded-full border-2 border-accent-teal/60 animate-pulse-ring-delay-4" />
        {/* Center tooth icon */}
        <div className="relative z-10 w-12 h-12 bg-accent-teal/20 rounded-full flex items-center justify-center">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            className="text-accent-teal"
          >
            <path
              d="M12 2C9.5 2 7.5 3.5 7 5.5C6.5 7.5 5 8.5 4 10C3 11.5 3 13.5 4 15C5 16.5 5.5 18 6 20C6.5 22 8 22 9 20.5C10 19 11 18 12 18C13 18 14 19 15 20.5C16 22 17.5 22 18 20C18.5 18 19 16.5 20 15C21 13.5 21 11.5 20 10C19 8.5 17.5 7.5 17 5.5C16.5 3.5 14.5 2 12 2Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Branding text */}
      <div className="mt-12 text-center">
        <h1 className="font-heading text-3xl font-bold text-text-primary text-center">
          Dental<span className="text-accent-teal">AI</span>
        </h1>
        <p className="text-text-secondary text-sm mt-2 max-w-xs font-medium text-center">
          AI-powered dental X-ray analysis.
          Detect, segment, and annotate with precision.
        </p>
      </div>

      {/* Decorative grid dots */}
      <div className="absolute inset-0 opacity-5">
        <div
          className="w-full h-full"
          style={{
            backgroundImage: 'radial-gradient(circle, #CCFF00 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>
    </div>
  );
}

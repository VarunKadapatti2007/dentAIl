import { ReactNode } from 'react';
import { CanvasRevealEffect } from './CanvasRevealEffect';

interface AuthLayoutProps {
  children: ReactNode;
}

/**
 * Layout for login/register pages: sign-in-flow-1 style background
 * (animated dot matrix + gradients) with content on top.
 */
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-black relative overflow-hidden">
      {/* Background: same as SignInPage in sign-in-flow-1 */}
      <div className="absolute inset-0 z-0">
        <CanvasRevealEffect
          animationSpeed={3}
          containerClassName="bg-black"
          colors={[[255, 255, 255], [255, 255, 255]]}
          dotSize={6}
          reverse={false}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(0,0,0,1)_0%,_transparent_100%)]" />
        <div className="absolute top-0 left-0 right-0 h-1/3 bg-gradient-to-b from-black to-transparent" />
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-1 flex-col">
        {children}
      </div>
    </div>
  );
}

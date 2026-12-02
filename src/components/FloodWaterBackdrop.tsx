import React, { useEffect, useRef } from 'react';
import { SimulationStatus } from '../types/simulation';

interface FloodWaterBackdropProps {
  /** Exact water height percentage (0-92) derived directly from shared simulation clock. */
  waterLevelPercent: number;
  status: SimulationStatus;
}

export const FloodWaterBackdrop: React.FC<FloodWaterBackdropProps> = ({
  waterLevelPercent,
  status,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef<number>(waterLevelPercent);
  const phaseRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number | null>(null);
  const statusRef = useRef<SimulationStatus>(status);
  const drawFrameRef = useRef<((ts: number) => void) | null>(null);

  levelRef.current = waterLevelPercent;
  statusRef.current = status;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timestamp: number) => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = timestamp;
      }
      const dtSeconds = Math.min(0.1, Math.max(0, (timestamp - lastFrameTimeRef.current) / 1000));
      lastFrameTimeRef.current = timestamp;

      const currentStatus = statusRef.current;
      const level = currentStatus === 'idle' ? 0 : Math.max(0, Math.min(94, levelRef.current));

      // Advance organic surface ripple only while running (and not reduced motion).
      // Freeze surface phase completely when paused or completed.
      if (currentStatus === 'running' && !prefersReducedMotion && level > 0.05) {
        phaseRef.current += dtSeconds * 0.65;
      } else if (currentStatus === 'idle') {
        phaseRef.current = 0;
      }

      ctx.clearRect(0, 0, width, height);

      if (level <= 0.05) return;

      const baseY = height * (1 - level / 100);
      const phase = phaseRef.current;
      const waveAmp = prefersReducedMotion ? 0 : 2.5 + Math.min(2.0, level * 0.025);
      const stepX = Math.max(12, Math.floor(width / 80));

      // Layer 1: Subtle deeper background swell
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + stepX; x += stepX) {
        const nx = x / Math.max(600, width);
        const yOffset = prefersReducedMotion
          ? 0
          : Math.sin(nx * Math.PI * 3.2 - phase * 0.75 + 1.1) * (waveAmp * 0.85) +
            Math.cos(nx * Math.PI * 6.5 + phase * 0.45) * (waveAmp * 0.35);
        ctx.lineTo(x, baseY - 3 + yOffset);
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const backGrad = ctx.createLinearGradient(0, baseY - 6, 0, height);
      backGrad.addColorStop(0, 'rgba(16, 37, 56, 0.44)');
      backGrad.addColorStop(0.5, 'rgba(11, 27, 44, 0.68)');
      backGrad.addColorStop(1, 'rgba(7, 17, 29, 0.88)');
      ctx.fillStyle = backGrad;
      ctx.fill();

      // Layer 2: Primary dark semi-transparent water body
      ctx.beginPath();
      ctx.moveTo(0, height);
      const surfacePoints: { x: number; y: number }[] = [];
      for (let x = 0; x <= width + stepX; x += stepX) {
        const nx = x / Math.max(600, width);
        const yOffset = prefersReducedMotion
          ? 0
          : Math.sin(nx * Math.PI * 2.6 + phase) * waveAmp +
            Math.sin(nx * Math.PI * 5.8 - phase * 0.6) * (waveAmp * 0.42);
        const py = baseY + yOffset;
        surfacePoints.push({ x, y: py });
        ctx.lineTo(x, py);
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const frontGrad = ctx.createLinearGradient(0, baseY, 0, height);
      frontGrad.addColorStop(0, 'rgba(23, 52, 78, 0.58)');
      frontGrad.addColorStop(0.28, 'rgba(16, 38, 60, 0.72)');
      frontGrad.addColorStop(1, 'rgba(8, 19, 32, 0.90)');
      ctx.fillStyle = frontGrad;
      ctx.fill();

      // Soft meniscus reflection highlight along the top waterline
      if (surfacePoints.length > 1) {
        ctx.beginPath();
        ctx.moveTo(surfacePoints[0].x, surfacePoints[0].y);
        for (let i = 1; i < surfacePoints.length; i++) {
          ctx.lineTo(surfacePoints[i].x, surfacePoints[i].y);
        }
        const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
        lineGrad.addColorStop(0, 'rgba(125, 165, 200, 0.08)');
        lineGrad.addColorStop(0.25, 'rgba(155, 195, 228, 0.22)');
        lineGrad.addColorStop(0.55, 'rgba(135, 175, 210, 0.14)');
        lineGrad.addColorStop(0.85, 'rgba(155, 195, 228, 0.20)');
        lineGrad.addColorStop(1, 'rgba(125, 165, 200, 0.08)');
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(surfacePoints[0].x, surfacePoints[0].y);
        for (let i = 1; i < surfacePoints.length; i++) {
          ctx.lineTo(surfacePoints[i].x, surfacePoints[i].y);
        }
        for (let i = surfacePoints.length - 1; i >= 0; i--) {
          ctx.lineTo(surfacePoints[i].x, surfacePoints[i].y + 18);
        }
        ctx.closePath();
        const shimmerGrad = ctx.createLinearGradient(0, baseY, 0, baseY + 18);
        shimmerGrad.addColorStop(0, 'rgba(120, 165, 205, 0.11)');
        shimmerGrad.addColorStop(1, 'rgba(120, 165, 205, 0)');
        ctx.fillStyle = shimmerGrad;
        ctx.fill();
      }
    };

    drawFrameRef.current = drawFrame;
    resize();
    const onResize = () => {
      resize();
      drawFrame(performance.now());
    };
    window.addEventListener('resize', onResize);

    drawFrame(performance.now());

    // Animate only while running; pause/idle/completed render static exact frame
    if (status === 'running' && !prefersReducedMotion) {
      const loop = (ts: number) => {
        drawFrame(ts);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      lastFrameTimeRef.current = null;
      drawFrameRef.current = null;
    };
  }, [status]);

  useEffect(() => {
    if (status !== 'paused' && drawFrameRef.current) {
      drawFrameRef.current(performance.now());
    }
  }, [waterLevelPercent, status]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
};

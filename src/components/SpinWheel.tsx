import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SpinState } from '../types/game';
import { sound } from '../utils/sound';

export interface WheelItem {
  id: string;
  label: string;
}

interface SpinWheelProps {
  items: WheelItem[];
  activeSpin: SpinState | null;
  onSpinComplete?: () => void;
}

const SLICE_PALETTE = [
  { bg: '#FFFFFF', text: '#181818' },
  { bg: '#FDEFA8', text: '#181818' },
  { bg: '#F3E5D8', text: '#181818' },
  { bg: '#E2C2C6', text: '#181818' },
  { bg: '#7A1B29', text: '#FFFFFF' },
  { bg: '#181818', text: '#FDEFA8' },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M', cx, cy,
    'L', start.x, start.y,
    'A', r, r, 0, largeArcFlag, 0, end.x, end.y,
    'Z',
  ].join(' ');
}

function truncateLabel(label: string, maxLen: number): string {
  const clean = label.trim().toUpperCase();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1) + '…';
}

export const SpinWheel: React.FC<SpinWheelProps> = ({ items, activeSpin, onSpinComplete }) => {
  const [rotation, setRotation] = useState(0);
  const [transitionDuration, setTransitionDuration] = useState(0);
  const completedSpinRef = useRef<number | null>(null);
  const tickIntervalRef = useRef<number | null>(null);

  const targetRotation = useMemo(() => {
    if (!activeSpin || items.length === 0) return 0;
    const targetIndex = items.findIndex((item) => item.id === activeSpin.targetId);
    const safeIndex = targetIndex >= 0 ? targetIndex : 0;
    const sliceAngle = 360 / items.length;
    const centerAngle = safeIndex * sliceAngle + sliceAngle / 2;
    const deterministicOffset =
      items.length > 1 ? (((activeSpin.startedAt % 100) / 100 - 0.5) * sliceAngle * 0.55) : 0;
    const landingAngle = 360 - centerAngle + deterministicOffset;
    return activeSpin.extraSpins * 360 + landingAngle;
  }, [activeSpin, items]);

  useEffect(() => {
    if (tickIntervalRef.current) {
      window.clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }

    if (!activeSpin) {
      setTransitionDuration(0);
      return;
    }

    const now = Date.now();
    const endTime = activeSpin.startedAt + activeSpin.durationMs;
    const remaining = endTime - now;

    if (remaining <= 0) {
      // Refresh mid-spin or after spin: snap immediately
      setTransitionDuration(0);
      setRotation(targetRotation);
      if (completedSpinRef.current !== activeSpin.startedAt) {
        completedSpinRef.current = activeSpin.startedAt;
        onSpinComplete?.();
      }
      return;
    }

    // Start from 0 and animate to targetRotation
    setTransitionDuration(0);
    setRotation(0);

    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setTransitionDuration(remaining);
        setRotation(targetRotation);
      });
    });

    // Play subtle tick sounds during spin
    let tickCount = 0;
    tickIntervalRef.current = window.setInterval(() => {
      tickCount += 1;
      if (tickCount < 24) {
        sound.playTick();
      }
    }, Math.max(90, Math.floor(remaining / 24)));

    const timer = window.setTimeout(() => {
      if (tickIntervalRef.current) {
        window.clearInterval(tickIntervalRef.current);
        tickIntervalRef.current = null;
      }
      if (completedSpinRef.current !== activeSpin.startedAt) {
        completedSpinRef.current = activeSpin.startedAt;
        sound.playFanfare();
        onSpinComplete?.();
      }
    }, remaining);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      if (tickIntervalRef.current) {
        window.clearInterval(tickIntervalRef.current);
        tickIntervalRef.current = null;
      }
    };
  }, [activeSpin, targetRotation, onSpinComplete]);

  const size = 360;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 166;
  const sliceAngle = items.length > 0 ? 360 / items.length : 360;

  return (
    <div className="relative mx-auto flex w-full max-w-[360px] flex-col items-center select-none">
      {/* Top Pointer */}
      <div className="z-20 -mb-4">
        <svg width="40" height="34" viewBox="0 0 40 34" className="overflow-visible">
          <polygon
            points="20,32 3,3 37,3"
            fill="#7A1B29"
            stroke="#181818"
            strokeWidth="3.5"
            strokeLinejoin="miter"
          />
        </svg>
      </div>

      {/* Wheel Container */}
      <div className="relative w-full aspect-square">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full overflow-visible"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition:
              transitionDuration > 0
                ? `transform ${transitionDuration}ms cubic-bezier(0.12, 0.85, 0.15, 1)`
                : 'none',
          }}
        >
          {items.length === 0 ? (
            <circle cx={cx} cy={cy} r={radius} fill="#E5E0D5" stroke="#181818" strokeWidth="5" />
          ) : items.length === 1 ? (
            <g>
              <circle cx={cx} cy={cy} r={radius} fill="#FDEFA8" stroke="#181818" strokeWidth="5" />
              <text
                x={cx}
                y={cy - 55}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#181818"
                className="font-display font-black uppercase"
                style={{ fontSize: '15px', letterSpacing: '0.02em' }}
              >
                {truncateLabel(items[0].label, 18)}
              </text>
            </g>
          ) : (
            items.map((item, idx) => {
              const startAngle = idx * sliceAngle;
              const endAngle = startAngle + sliceAngle;
              const midAngle = startAngle + sliceAngle / 2;
              const palette = SLICE_PALETTE[idx % SLICE_PALETTE.length];
              const textRadius = radius * 0.62;
              const textPos = polarToCartesian(cx, cy, textRadius, midAngle);
              const maxChars = items.length > 10 ? 10 : items.length > 6 ? 13 : 16;

              return (
                <g key={item.id}>
                  <path
                    d={createSlicePath(cx, cy, radius, startAngle, endAngle)}
                    fill={palette.bg}
                    stroke="#181818"
                    strokeWidth="2.5"
                  />
                  <text
                    x={textPos.x}
                    y={textPos.y}
                    fill={palette.text}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${midAngle - 90}, ${textPos.x}, ${textPos.y})`}
                    className="font-display font-black uppercase"
                    style={{
                      fontSize: items.length > 10 ? '10px' : items.length > 6 ? '11.5px' : '13px',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {truncateLabel(item.label, maxChars)}
                  </text>
                </g>
              );
            })
          )}

          {/* Outer Thick Border */}
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#181818" strokeWidth="5" />

          {/* Center Hub */}
          <circle cx={cx} cy={cy} r="22" fill="#FFFFFF" stroke="#181818" strokeWidth="4" />
          <circle cx={cx} cy={cy} r="9" fill="#7A1B29" stroke="#181818" strokeWidth="2.5" />
        </svg>
      </div>
    </div>
  );
};

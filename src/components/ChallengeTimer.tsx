import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, ArrowRight } from 'lucide-react';
import { sound } from '../utils/sound';
import { getScoreCategory } from '../utils/scoring';

interface ChallengeTimerProps {
  playerName: string;
  topicText: string;
  topicCategory: string;
  timerStatus: 'IDLE' | 'RUNNING' | 'PAUSED' | 'FINISHED';
  timerDurationMs: number;
  timerEndAt: number | null;
  timerRemainingMs: number;
  clockOffsetMs?: number;
  isHost: boolean;
  currentScore?: number | null;
  onSelectScore?: (score: number | null) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onCompleteRound: () => void;
  onTimerFinish?: () => void;
}

export const ChallengeTimer: React.FC<ChallengeTimerProps> = ({
  playerName,
  topicText,
  topicCategory,
  timerStatus,
  timerDurationMs,
  timerEndAt,
  timerRemainingMs,
  clockOffsetMs = 0,
  isHost,
  currentScore,
  onSelectScore,
  onStart,
  onPause,
  onResume,
  onReset,
  onCompleteRound,
  onTimerFinish,
}) => {
  const [displayMs, setDisplayMs] = useState<number>(() => {
    if (timerStatus === 'RUNNING' && timerEndAt) {
      return Math.max(0, timerEndAt - clockOffsetMs - Date.now());
    }
    if (timerStatus === 'FINISHED') return 0;
    return timerRemainingMs;
  });

  const lastBeepSecRef = useRef<number | null>(null);
  const finishedTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    if (timerStatus !== 'RUNNING') {
      lastBeepSecRef.current = null;
      finishedTriggeredRef.current = timerStatus === 'FINISHED';
      setDisplayMs(timerStatus === 'FINISHED' ? 0 : timerRemainingMs);
      return;
    }

    const update = () => {
      if (!timerEndAt) return;
      const remaining = Math.max(0, timerEndAt - clockOffsetMs - Date.now());
      setDisplayMs(remaining);

      const sec = Math.ceil(remaining / 1000);
      if (sec > 0 && sec <= 10 && lastBeepSecRef.current !== sec) {
        lastBeepSecRef.current = sec;
        sound.playCountdownBeep();
      }

      if (remaining <= 0 && !finishedTriggeredRef.current) {
        finishedTriggeredRef.current = true;
        sound.playBuzzer();
        onTimerFinish?.();
      }
    };

    update();
    const interval = window.setInterval(update, 100);
    return () => window.clearInterval(interval);
  }, [timerStatus, timerEndAt, timerRemainingMs, clockOffsetMs, onTimerFinish]);

  const totalSeconds = Math.ceil(displayMs / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progressPct = Math.max(0, Math.min(100, (displayMs / timerDurationMs) * 100));
  const isUrgent = timerStatus === 'RUNNING' && totalSeconds <= 10 && totalSeconds > 0;
  const isFinished = timerStatus === 'FINISHED' || (timerStatus === 'RUNNING' && displayMs <= 0);

  return (
    <div
      className={`border-[3px] bg-white transition-colors ${
        isUrgent || isFinished
          ? 'border-[#7A1B29] shadow-[6px_6px_0px_#7A1B29]'
          : 'border-[#181818] shadow-[6px_6px_0px_#181818]'
      }`}
    >
      {/* Speaker Header Bar */}
      <div className="border-b-[3px] border-[#181818] bg-[#FDEFA8] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono-tech text-xs font-bold uppercase tracking-widest text-[#181818]/80 block">
            PEMBICARA TERPILIH
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-black uppercase tracking-tight text-[#7A1B29] leading-none mt-1">
            {playerName}
          </h2>
        </div>
        <span className="inline-block border-2 border-[#181818] bg-white px-3 py-1 font-mono-tech text-xs font-bold uppercase tracking-wider shadow-[3px_3px_0px_#7A1B29] -rotate-2">
          {topicCategory}
        </span>
      </div>

      {/* Topic Prompt */}
      <div className="px-6 py-8 text-center border-b-[3px] border-[#181818] bg-white">
        <p className="font-mono-tech text-xs font-bold uppercase tracking-widest text-[#6B655C] mb-3">
          TOPIK TANTANGAN
        </p>
        <p className="font-body text-xl sm:text-2xl md:text-3xl font-bold text-[#181818] leading-snug max-w-2xl mx-auto">
          &ldquo;{topicText}&rdquo;
        </p>
      </div>

      {/* Countdown Block */}
      <div className={`px-6 py-8 text-center ${isFinished ? 'bg-[#7A1B29] text-white' : 'bg-[#F6F4EF]'}`}>
        <div
          className={`font-mono-tech text-6xl sm:text-7xl md:text-8xl font-extrabold tracking-tight leading-none ${
            isFinished
              ? 'text-[#FDEFA8] animate-pulse'
              : isUrgent
              ? 'text-[#7A1B29]'
              : 'text-[#181818]'
          }`}
        >
          {formattedTime}
        </div>

        {isFinished && (
          <div className="mt-3 inline-block border-2 border-[#181818] bg-[#FDEFA8] px-4 py-1 font-display text-sm font-black uppercase tracking-wider text-[#181818] shadow-[3px_3px_0px_#181818]">
            WAKTU HABIS!
          </div>
        )}

        {/* Chunky Flat Progress Bar */}
        <div className="mt-6 h-5 w-full border-[3px] border-[#181818] bg-white">
          <div
            className={`h-full transition-all duration-100 ${
              isUrgent || isFinished ? 'bg-[#7A1B29]' : 'bg-[#181818]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Host Scoring (Input Angka 10-100 + 5 Kategori) */}
        {isHost && onSelectScore && (() => {
          const category = getScoreCategory(currentScore);
          return (
            <div className="mt-6 border-2 border-[#181818] bg-white p-4 text-left shadow-[3px_3px_0px_#181818]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <label
                  htmlFor="host-score-input"
                  className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818]"
                >
                  INPUT NILAI HOST (10–100)
                </label>
                {category && (
                  <span
                    className={`border border-[#181818] px-2 py-0.5 font-mono-tech text-[11px] font-bold uppercase ${category.badgeBg} ${category.badgeText}`}
                  >
                    {category.label}
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  id="host-score-input"
                  type="number"
                  min={10}
                  max={100}
                  value={currentScore ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                      onSelectScore(null);
                      return;
                    }
                    const parsed = Math.max(0, Math.min(100, Number(raw)));
                    if (!Number.isNaN(parsed)) {
                      onSelectScore(parsed);
                    }
                  }}
                  placeholder="Masukkan nilai (10-100)"
                  className="w-full sm:w-44 border-2 border-[#181818] bg-[#F6F4EF] px-3 py-2 font-mono-tech text-base font-bold text-[#181818] focus:bg-white focus:outline-none"
                />
                <div className="font-body text-xs font-semibold text-[#6B655C]">
                  {category ? (
                    <span className="text-[#181818]">{category.description}</span>
                  ) : (
                    <span>10–20 • 21–40 • 41–60 • 61–80 • 81–100</span>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Host Timer Controls */}
        {isHost && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {timerStatus === 'IDLE' && (
              <button
                onClick={onStart}
                className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#7A1B29] px-5 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Mulai Timer
              </button>
            )}

            {timerStatus === 'RUNNING' && (
              <button
                onClick={onPause}
                className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#FDEFA8] px-5 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#181818] shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                Jeda
              </button>
            )}

            {timerStatus === 'PAUSED' && (
              <button
                onClick={onResume}
                className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#7A1B29] px-5 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Lanjutkan
              </button>
            )}

            <button
              onClick={onReset}
              className="flex items-center gap-2 border-[3px] border-[#181818] bg-white px-4 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#181818] shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset 60d
            </button>

            <button
              onClick={onCompleteRound}
              className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#181818] px-5 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#FDEFA8] shadow-[4px_4px_0px_#7A1B29] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
            >
              Selesai &amp; Lanjut Ronde Berikutnya
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

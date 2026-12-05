import React, { useState } from 'react';
import { X, History, RotateCcw, RefreshCw } from 'lucide-react';
import type { Player, RoundHistory, Topic } from '../types/game';

interface HostUtilityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  history: RoundHistory[];
  eliminatedPlayers: Player[];
  eliminatedTopics: Topic[];
  onRestorePlayer: (playerId: string) => void;
  onRestoreTopic: (topicId: string) => void;
  onResetPool: () => void;
}

export const HostUtilityDrawer: React.FC<HostUtilityDrawerProps> = ({
  isOpen,
  onClose,
  history,
  eliminatedPlayers,
  eliminatedTopics,
  onRestorePlayer,
  onRestoreTopic,
  onResetPool,
}) => {
  const [tab, setTab] = useState<'HISTORY' | 'ELIMINATED'>('HISTORY');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#181818]/50">
      <div className="flex h-full w-full max-w-md flex-col border-l-[3px] border-[#181818] bg-[#F6F4EF]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-[#181818] bg-[#FDEFA8] px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#7A1B29]" />
            <h3 className="font-display text-lg font-black uppercase tracking-tight text-[#181818]">
              PANEL HOST
            </h3>
          </div>
          <button
            onClick={onClose}
            className="border-2 border-[#181818] bg-white p-1.5 shadow-[2px_2px_0px_#181818] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer"
            aria-label="Tutup Panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b-[3px] border-[#181818] bg-white">
          <button
            onClick={() => setTab('HISTORY')}
            className={`py-3 font-mono-tech text-xs font-bold uppercase tracking-wider border-r-[3px] border-[#181818] cursor-pointer ${
              tab === 'HISTORY' ? 'bg-[#181818] text-[#FDEFA8]' : 'bg-white text-[#181818] hover:bg-[#F3E5D8]'
            }`}
          >
            Riwayat Ronde ({history.length})
          </button>
          <button
            onClick={() => setTab('ELIMINATED')}
            className={`py-3 font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer ${
              tab === 'ELIMINATED' ? 'bg-[#181818] text-[#FDEFA8]' : 'bg-white text-[#181818] hover:bg-[#F3E5D8]'
            }`}
          >
            Tereliminasi ({eliminatedPlayers.length + eliminatedTopics.length})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'HISTORY' ? (
            history.length === 0 ? (
              <div className="border-2 border-[#181818] bg-white p-6 text-center">
                <p className="font-mono-tech text-xs font-bold uppercase text-[#6B655C]">
                  Belum ada ronde yang selesai.
                </p>
              </div>
            ) : (
              [...history].reverse().map((item) => (
                <div
                  key={`${item.round}-${item.completedAt}`}
                  className="border-2 border-[#181818] bg-white p-4 shadow-[3px_3px_0px_#181818]"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="border border-[#181818] bg-[#FDEFA8] px-2 py-0.5 font-mono-tech text-[11px] font-bold uppercase">
                      RONDE {String(item.round).padStart(2, '0')}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#6B655C]">
                      {new Date(item.completedAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="font-display text-base font-black uppercase text-[#7A1B29]">
                    {item.playerName}
                  </p>
                  <p className="mt-1 font-body text-sm font-medium text-[#181818]">
                    &ldquo;{item.topicText}&rdquo;
                  </p>
                </div>
              ))
            )
          ) : (
            <div className="space-y-6">
              {/* Eliminated Players */}
              <div>
                <h4 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818] mb-2">
                  Peserta Tereliminasi ({eliminatedPlayers.length})
                </h4>
                {eliminatedPlayers.length === 0 ? (
                  <p className="border-2 border-[#181818] bg-[#E5E0D5] p-3 font-mono-tech text-xs text-[#6B655C]">
                    Tidak ada peserta tereliminasi.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {eliminatedPlayers.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between border-2 border-[#181818] bg-[#E5E0D5] px-3 py-2"
                      >
                        <span className="font-body text-sm font-bold text-[#6B655C] line-through opacity-50">
                          {p.name}
                        </span>
                        <button
                          onClick={() => onRestorePlayer(p.id)}
                          className="flex items-center gap-1 border-2 border-[#181818] bg-white px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase hover:bg-[#FDEFA8] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Pulihkan
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Eliminated Topics */}
              <div>
                <h4 className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818] mb-2">
                  Topik Tereliminasi ({eliminatedTopics.length})
                </h4>
                {eliminatedTopics.length === 0 ? (
                  <p className="border-2 border-[#181818] bg-[#E5E0D5] p-3 font-mono-tech text-xs text-[#6B655C]">
                    Tidak ada topik tereliminasi.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {eliminatedTopics.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-start justify-between gap-2 border-2 border-[#181818] bg-[#E5E0D5] px-3 py-2"
                      >
                        <span className="font-body text-xs font-semibold text-[#6B655C] line-through opacity-50">
                          {t.text}
                        </span>
                        <button
                          onClick={() => onRestoreTopic(t.id)}
                          className="shrink-0 flex items-center gap-1 border-2 border-[#181818] bg-white px-2.5 py-1 font-mono-tech text-[11px] font-bold uppercase hover:bg-[#FDEFA8] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Pulihkan
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Reset Pool */}
        <div className="border-t-[3px] border-[#181818] bg-white p-4">
          <button
            onClick={onResetPool}
            className="w-full flex items-center justify-center gap-2 border-[3px] border-[#181818] bg-[#7A1B29] py-3 font-mono-tech text-xs font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reset Pool (Pulihkan Semua)
          </button>
        </div>
      </div>
    </div>
  );
};

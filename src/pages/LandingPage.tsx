import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Users, ArrowRight, History, AlertTriangle } from 'lucide-react';
import { DEFAULT_TOPICS } from '../data/defaultTopics';
import { isSupabaseConfigured } from '../lib/supabase';
import type { RecentRoom, RoomState } from '../types/game';
import {
  generateRoomCode,
  generateUUID,
  getRecentRooms,
  saveRecentRoom,
  setClientIdentity,
  setHostState,
  setHostToken,
} from '../utils/storage';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [hostName, setHostName] = useState('');
  const [hostParticipates, setHostParticipates] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [recentRooms] = useState<RecentRoom[]>(() => getRecentRooms());

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = hostName.trim();
    if (!trimmedName) {
      setError('Masukkan nama Host terlebih dahulu.');
      return;
    }

    const roomCode = generateRoomCode(5);
    const hostToken = generateUUID();
    const playerId = generateUUID();

    const initialState: RoomState = {
      roomCode,
      phase: 'LOBBY',
      round: 1,
      players: [
        {
          id: playerId,
          name: trimmedName,
          isHost: true,
          participating: hostParticipates,
          eliminated: false,
          joinedAt: Date.now(),
        },
      ],
      topics: DEFAULT_TOPICS.map((t) => ({
        ...t,
        id: generateUUID(),
      })),
      currentPlayerId: null,
      currentTopicId: null,
      activeSpin: null,
      timerStatus: 'IDLE',
      timerDurationMs: 60000,
      timerEndAt: null,
      timerRemainingMs: 60000,
      history: [],
      updatedAt: Date.now(),
    };

    setHostToken(roomCode, hostToken);
    setHostState(roomCode, initialState);
    setClientIdentity(roomCode, { playerId, name: trimmedName });
    saveRecentRoom({
      roomCode,
      role: 'HOST',
      name: trimmedName,
      lastVisitedAt: Date.now(),
    });

    navigate(`/room/${roomCode}`);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCode.trim().toUpperCase();
    const trimmedName = joinName.trim();

    if (cleanCode.length < 4) {
      setError('Kode room tidak valid.');
      return;
    }
    if (!trimmedName) {
      setError('Masukkan nama tampilanmu terlebih dahulu.');
      return;
    }

    const playerId = generateUUID();
    setClientIdentity(cleanCode, { playerId, name: trimmedName });
    saveRecentRoom({
      roomCode: cleanCode,
      role: 'PESERTA',
      name: trimmedName,
      lastVisitedAt: Date.now(),
    });

    navigate(`/room/${cleanCode}`);
  };

  return (
    <div className="min-h-screen bg-[#F6F4EF] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        {/* Hero Header */}
        <header className="mb-10 text-center">
          <div className="mb-4 inline-block border-2 border-[#181818] bg-[#FDEFA8] px-3 py-1 font-mono-tech text-xs font-bold uppercase tracking-widest text-[#181818] shadow-[3px_3px_0px_#7A1B29] -rotate-2">
            REALTIME MULTIPLAYER MINIGAME
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[0.92] text-[#181818]">
            ONE MINUTE <span className="text-[#7A1B29]">CHALLENGE</span>
          </h1>
          <p className="mt-4 mx-auto max-w-xl font-body text-base sm:text-lg font-semibold text-[#181818]/80">
            Putar roda gacha secara langsung bersama teman, dapatkan topik dadakan, dan buktikan kemampuan bicaramu dalam 60 detik!
          </p>
        </header>

        {!isSupabaseConfigured && (
          <div className="mb-6 flex items-start gap-3 border-[3px] border-[#181818] bg-[#FDEFA8] p-4 shadow-[4px_4px_0px_#7A1B29]">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#7A1B29] mt-0.5" />
            <div className="font-body text-sm font-semibold text-[#181818]">
              <strong>Mode Lokal / Konfigurasi Diperlukan:</strong> Variabel{' '}
              <code className="font-mono-tech bg-white px-1 border border-[#181818]">VITE_SUPABASE_URL</code> dan{' '}
              <code className="font-mono-tech bg-white px-1 border border-[#181818]">VITE_SUPABASE_ANON_KEY</code> belum diatur.
              Sinkronisasi multiplayer membutuhkan Supabase Realtime.
            </div>
          </div>
        )}

        {/* Active Session Banner */}
        {recentRooms.length > 0 && (
          <div className="mb-8 border-[3px] border-[#181818] bg-white p-4 sm:p-5 shadow-[5px_5px_0px_#7A1B29]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="border-2 border-[#181818] bg-[#FDEFA8] p-2">
                  <History className="w-5 h-5 text-[#7A1B29]" />
                </div>
                <div>
                  <p className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#6B655C]">
                    SESI TERAKHIR DITEMUKAN
                  </p>
                  <p className="font-display text-base font-black uppercase text-[#181818]">
                    ROOM {recentRooms[0].roomCode}{' '}
                    <span className="font-mono-tech text-xs font-bold text-[#7A1B29]">
                      ({recentRooms[0].role} • {recentRooms[0].name})
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => navigate(`/room/${recentRooms[0].roomCode}`)}
                className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#FDEFA8] px-4 py-2.5 font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818] shadow-[3px_3px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-transform duration-100 cursor-pointer"
              >
                Lanjutkan Room Sebelumnya
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 border-[3px] border-[#7A1B29] bg-white px-4 py-3 font-mono-tech text-xs font-bold uppercase text-[#7A1B29] shadow-[4px_4px_0px_#7A1B29]">
            {error}
          </div>
        )}

        {/* Two Main Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Buat Room (Host) */}
          <form
            onSubmit={handleCreateRoom}
            className="flex flex-col justify-between border-[3px] border-[#181818] bg-white p-6 shadow-[6px_6px_0px_#181818]"
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="border-2 border-[#181818] bg-[#7A1B29] px-2.5 py-1 font-mono-tech text-xs font-bold uppercase tracking-wider text-white rotate-1">
                  HOST
                </span>
                <Sparkles className="w-6 h-6 text-[#7A1B29]" />
              </div>
              <h2 className="font-display text-2xl font-black uppercase tracking-tight text-[#181818]">
                BUAT ROOM BARU
              </h2>
              <p className="mt-1 font-body text-sm font-medium text-[#6B655C]">
                Kamu menjadi Host yang mengendalikan putaran gacha &amp; timer.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818] mb-1.5">
                    Nama Host
                  </label>
                  <input
                    type="text"
                    value={hostName}
                    onChange={(e) => {
                      setHostName(e.target.value);
                      setError(null);
                    }}
                    placeholder="Contoh: Budi"
                    maxLength={24}
                    className="w-full border-2 border-[#181818] bg-[#F6F4EF] px-3.5 py-2.5 font-body text-base font-semibold text-[#181818] placeholder:text-[#6B655C]/60 focus:bg-white focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hostParticipates}
                    onChange={(e) => setHostParticipates(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#7A1B29] border-2 border-[#181818]"
                  />
                  <span className="font-body text-sm font-semibold text-[#181818]">
                    Ikut masuk daftar gacha (Host ikut main)
                  </span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="mt-6 w-full flex items-center justify-center gap-2 border-[3px] border-[#181818] bg-[#7A1B29] py-3.5 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
            >
              Buat Room Sekarang
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Gabung Room (Peserta) */}
          <form
            onSubmit={handleJoinRoom}
            className="flex flex-col justify-between border-[3px] border-[#181818] bg-white p-6 shadow-[6px_6px_0px_#7A1B29]"
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <span className="border-2 border-[#181818] bg-[#FDEFA8] px-2.5 py-1 font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818] -rotate-1">
                  PESERTA
                </span>
                <Users className="w-6 h-6 text-[#181818]" />
              </div>
              <h2 className="font-display text-2xl font-black uppercase tracking-tight text-[#181818]">
                GABUNG ROOM
              </h2>
              <p className="mt-1 font-body text-sm font-medium text-[#6B655C]">
                Masukkan kode 5 huruf dari Host untuk ikut bermain.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818] mb-1.5">
                    Kode Room
                  </label>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value.toUpperCase());
                      setError(null);
                    }}
                    placeholder="CONTOH: K7M2P"
                    maxLength={8}
                    className="w-full border-2 border-[#181818] bg-[#F6F4EF] px-3.5 py-2.5 font-mono-tech text-lg font-bold uppercase tracking-widest text-[#181818] placeholder:text-[#6B655C]/60 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono-tech text-xs font-bold uppercase tracking-wider text-[#181818] mb-1.5">
                    Nama Tampilan
                  </label>
                  <input
                    type="text"
                    value={joinName}
                    onChange={(e) => {
                      setJoinName(e.target.value);
                      setError(null);
                    }}
                    placeholder="Contoh: Sari"
                    maxLength={24}
                    className="w-full border-2 border-[#181818] bg-[#F6F4EF] px-3.5 py-2.5 font-body text-base font-semibold text-[#181818] placeholder:text-[#6B655C]/60 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="mt-6 w-full flex items-center justify-center gap-2 border-[3px] border-[#181818] bg-[#FDEFA8] py-3.5 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#181818] shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
            >
              Masuk ke Room
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  Copy,
  Check,
  Volume2,
  VolumeX,
  Users,
  Plus,
  Trash2,
  Play,
  RotateCcw,
  ArrowRight,
  SlidersHorizontal,
  Wifi,
  WifiOff,
  Home,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type {
  ClientIdentity,
  Player,
  RoomState,
  Topic,
  TopicCategory,
} from '../types/game';
import {
  generateUUID,
  getCachedRoomState,
  getClientIdentity,
  getHostState,
  getHostToken,
  saveRecentRoom,
  setCachedRoomState,
  setClientIdentity,
  setHostState,
} from '../utils/storage';
import { sound } from '../utils/sound';
import { getScoreCategory } from '../utils/scoring';
import { SpinWheel } from '../components/SpinWheel';
import { ChallengeTimer } from '../components/ChallengeTimer';
import { HostUtilityDrawer } from '../components/HostUtilityDrawer';

const CATEGORIES: TopicCategory[] = ['Custom', 'Imajinatif', 'Opini & Debat', 'Persuasif'];

export const GameRoomPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const roomCode = (code || '').toUpperCase();

  const isHost = Boolean(getHostToken(roomCode));
  const [identity, setIdentity] = useState<ClientIdentity | null>(() => getClientIdentity(roomCode));
  const [joinNameInput, setJoinNameInput] = useState('');

  const [roomState, setRoomState] = useState<RoomState | null>(() => {
    if (isHost) return getHostState(roomCode);
    return getCachedRoomState(roomCode);
  });

  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [isConnected, setIsConnected] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [copiedType, setCopiedType] = useState<'CODE' | 'LINK' | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Topic form
  const [topicText, setTopicText] = useState('');
  const [topicCategory, setTopicCategory] = useState<TopicCategory>('Custom');

  // Spin landing state
  const [spinLandedAt, setSpinLandedAt] = useState<number | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);

  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);
  const roomStateRef = useRef<RoomState | null>(roomState);
  roomStateRef.current = roomState;

  const commitHostState = useCallback(
    (nextState: RoomState, eventType: 'SYNC_STATE' | 'SPIN_PLAYER_START' | 'SPIN_TOPIC_START' = 'SYNC_STATE') => {
      const stamped: RoomState = { ...nextState, updatedAt: Date.now() };
      setRoomState(stamped);
      setHostState(roomCode, stamped);
      setCachedRoomState(roomCode, stamped);
      channelRef.current?.send({
        type: 'broadcast',
        event: eventType,
        payload: stamped,
      });
    },
    [roomCode]
  );

  // Connect to Supabase Realtime Broadcast + Presence
  useEffect(() => {
    if (!roomCode || !identity || !supabase) return;

    const channel = supabase.channel(`omc-room-${roomCode}`, {
      config: {
        presence: { key: identity.playerId },
        broadcast: { self: false },
      },
    });

    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'SYNC_STATE' }, ({ payload }) => {
        if (isHost) return;
        const incoming = payload as RoomState;
        setClockOffsetMs(incoming.updatedAt - Date.now());
        setRoomState(incoming);
        setCachedRoomState(roomCode, incoming);
      })
      .on('broadcast', { event: 'SPIN_PLAYER_START' }, ({ payload }) => {
        if (isHost) return;
        const incoming = payload as RoomState;
        setClockOffsetMs(incoming.updatedAt - Date.now());
        setSpinLandedAt(null);
        setRoomState(incoming);
        setCachedRoomState(roomCode, incoming);
      })
      .on('broadcast', { event: 'SPIN_TOPIC_START' }, ({ payload }) => {
        if (isHost) return;
        const incoming = payload as RoomState;
        setClockOffsetMs(incoming.updatedAt - Date.now());
        setSpinLandedAt(null);
        setRoomState(incoming);
        setCachedRoomState(roomCode, incoming);
      })
      .on('broadcast', { event: 'REQUEST_SYNC' }, () => {
        if (!isHost || !roomStateRef.current) return;
        channel.send({
          type: 'broadcast',
          event: 'SYNC_STATE',
          payload: roomStateRef.current,
        });
      })
      .on('broadcast', { event: 'PLAYER_JOIN' }, ({ payload }) => {
        if (!isHost || !roomStateRef.current) return;
        const { playerId, name, isHost: pIsHost, participating } = payload as {
          playerId: string;
          name: string;
          isHost: boolean;
          participating: boolean;
        };
        const current = roomStateRef.current;
        const exists = current.players.some((p) => p.id === playerId);
        if (exists) {
          // Just sync current state back
          channel.send({
            type: 'broadcast',
            event: 'SYNC_STATE',
            payload: current,
          });
          return;
        }
        const newPlayer: Player = {
          id: playerId,
          name,
          isHost: pIsHost,
          participating,
          eliminated: false,
          joinedAt: Date.now(),
        };
        commitHostState({
          ...current,
          players: [...current.players, newPlayer],
        });
      })
      .on('broadcast', { event: 'ADD_TOPIC' }, ({ payload }) => {
        if (!isHost || !roomStateRef.current) return;
        const { text, category, addedBy } = payload as {
          text: string;
          category: TopicCategory;
          addedBy: string;
        };
        const current = roomStateRef.current;
        const newTopic: Topic = {
          id: generateUUID(),
          text,
          category,
          addedBy,
          eliminated: false,
        };
        commitHostState({
          ...current,
          topics: [...current.topics, newTopic],
        });
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const ids = new Set<string>(Object.keys(state));
        setOnlineIds(ids);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setIsConnected(true);
          await channel.track({
            playerId: identity.playerId,
            name: identity.name,
            onlineAt: Date.now(),
          });

          if (isHost && roomStateRef.current) {
            channel.send({
              type: 'broadcast',
              event: 'SYNC_STATE',
              payload: roomStateRef.current,
            });
          } else {
            channel.send({
              type: 'broadcast',
              event: 'PLAYER_JOIN',
              payload: {
                playerId: identity.playerId,
                name: identity.name,
                isHost: false,
                participating: true,
              },
            });
            channel.send({
              type: 'broadcast',
              event: 'REQUEST_SYNC',
              payload: { requesterId: identity.playerId },
            });
          }
        } else {
          setIsConnected(false);
        }
      });

    return () => {
      supabase?.removeChannel(channel);
      channelRef.current = null;
    };
  }, [roomCode, identity, isHost, commitHostState]);

  const activePlayers = useMemo(
    () => (roomState?.players || []).filter((p) => p.participating && !p.eliminated),
    [roomState]
  );

  const activeTopics = useMemo(
    () => (roomState?.topics || []).filter((t) => !t.eliminated),
    [roomState]
  );

  const eliminatedPlayers = useMemo(
    () => (roomState?.players || []).filter((p) => p.eliminated),
    [roomState]
  );

  const eliminatedTopics = useMemo(
    () => (roomState?.topics || []).filter((t) => t.eliminated),
    [roomState]
  );

  const currentPlayer = useMemo(
    () => roomState?.players.find((p) => p.id === roomState.currentPlayerId) || null,
    [roomState]
  );

  const currentTopic = useMemo(
    () => roomState?.topics.find((t) => t.id === roomState.currentTopicId) || null,
    [roomState]
  );

  const isSpinFinished = useMemo(() => {
    if (!roomState?.activeSpin) return false;
    return (
      spinLandedAt === roomState.activeSpin.startedAt ||
      Date.now() >= roomState.activeSpin.startedAt + roomState.activeSpin.durationMs
    );
  }, [roomState?.activeSpin, spinLandedAt]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = joinNameInput.trim();
    if (!trimmed) return;
    const newIdentity: ClientIdentity = {
      playerId: generateUUID(),
      name: trimmed,
    };
    setClientIdentity(roomCode, newIdentity);
    saveRecentRoom({
      roomCode,
      role: 'PESERTA',
      name: trimmed,
      lastVisitedAt: Date.now(),
    });
    setIdentity(newIdentity);
  };

  const handleCopy = (type: 'CODE' | 'LINK') => {
    const text = type === 'CODE' ? roomCode : window.location.href;
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1800);
  };

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = topicText.trim();
    if (!trimmed || !identity) return;

    if (isHost && roomState) {
      const newTopic: Topic = {
        id: generateUUID(),
        text: trimmed,
        category: topicCategory,
        addedBy: identity.name,
        eliminated: false,
      };
      commitHostState({
        ...roomState,
        topics: [...roomState.topics, newTopic],
      });
    } else {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'ADD_TOPIC',
        payload: {
          text: trimmed,
          category: topicCategory,
          addedBy: identity.name,
        },
      });
    }
    setTopicText('');
  };

  // Host Actions
  const handleDeleteTopic = (topicId: string) => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      topics: roomState.topics.filter((t) => t.id !== topicId),
    });
  };

  const handleRemovePlayer = (playerId: string) => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      players: roomState.players.filter((p) => p.id !== playerId),
    });
  };

  const handleStartGacha = () => {
    if (!isHost || !roomState || activePlayers.length === 0 || activeTopics.length === 0) return;
    setSpinLandedAt(null);
    commitHostState({
      ...roomState,
      phase: 'SPIN_PLAYER',
      currentPlayerId: null,
      currentTopicId: null,
      activeSpin: null,
    });
  };

  const handleSpinPlayer = () => {
    if (!isHost || !roomState || activePlayers.length === 0) return;
    const winner = activePlayers[Math.floor(Math.random() * activePlayers.length)];
    const extraSpins = 5 + Math.floor(Math.random() * 4);
    const startedAt = Date.now();
    setSpinLandedAt(null);
    commitHostState(
      {
        ...roomState,
        currentPlayerId: winner.id,
        activeSpin: {
          type: 'PLAYER',
          targetId: winner.id,
          extraSpins,
          durationMs: 4500,
          startedAt,
        },
      },
      'SPIN_PLAYER_START'
    );
  };

  const handleProceedToTopicSpin = () => {
    if (!isHost || !roomState) return;
    setSpinLandedAt(null);
    commitHostState({
      ...roomState,
      phase: 'SPIN_TOPIC',
      currentTopicId: null,
      activeSpin: null,
    });
  };

  const handleSpinTopic = () => {
    if (!isHost || !roomState || activeTopics.length === 0) return;
    const winner = activeTopics[Math.floor(Math.random() * activeTopics.length)];
    const extraSpins = 5 + Math.floor(Math.random() * 4);
    const startedAt = Date.now();
    setSpinLandedAt(null);
    commitHostState(
      {
        ...roomState,
        currentTopicId: winner.id,
        activeSpin: {
          type: 'TOPIC',
          targetId: winner.id,
          extraSpins,
          durationMs: 4500,
          startedAt,
        },
      },
      'SPIN_TOPIC_START'
    );
  };

  const handleReadyTimer = () => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      phase: 'CHALLENGE_TIMER',
      activeSpin: null,
      timerStatus: 'IDLE',
      timerDurationMs: 60000,
      timerEndAt: null,
      timerRemainingMs: 60000,
    });
  };

  const handleStartTimer = () => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      timerStatus: 'RUNNING',
      timerEndAt: Date.now() + roomState.timerRemainingMs,
    });
  };

  const handlePauseTimer = () => {
    if (!isHost || !roomState || !roomState.timerEndAt) return;
    const remaining = Math.max(0, roomState.timerEndAt - Date.now());
    commitHostState({
      ...roomState,
      timerStatus: 'PAUSED',
      timerEndAt: null,
      timerRemainingMs: remaining,
    });
  };

  const handleResumeTimer = () => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      timerStatus: 'RUNNING',
      timerEndAt: Date.now() + roomState.timerRemainingMs,
    });
  };

  const handleResetTimer = () => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      timerStatus: 'IDLE',
      timerEndAt: null,
      timerRemainingMs: roomState.timerDurationMs,
    });
  };

  const handleTimerFinish = useCallback(() => {
    if (!isHost || !roomStateRef.current) return;
    if (roomStateRef.current.timerStatus === 'FINISHED') return;
    commitHostState({
      ...roomStateRef.current,
      timerStatus: 'FINISHED',
      timerEndAt: null,
      timerRemainingMs: 0,
    });
  }, [isHost, commitHostState]);

  const handleSelectScore = (score: number | null) => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      currentScore: score,
    });
  };

  const handleCompleteRound = () => {
    if (!isHost || !roomState || !currentPlayer || !currentTopic) return;
    const updatedPlayers = roomState.players.map((p) =>
      p.id === currentPlayer.id ? { ...p, eliminated: true } : p
    );
    const updatedTopics = roomState.topics.map((t) =>
      t.id === currentTopic.id ? { ...t, eliminated: true } : t
    );

    const remainingPlayers = updatedPlayers.filter((p) => p.participating && !p.eliminated);
    const remainingTopics = updatedTopics.filter((t) => !t.eliminated);
    const nextPhase =
      remainingPlayers.length === 0 || remainingTopics.length === 0 ? 'GAME_OVER' : 'SPIN_PLAYER';

    setSpinLandedAt(null);
    commitHostState({
      ...roomState,
      phase: nextPhase,
      round: roomState.round + 1,
      players: updatedPlayers,
      topics: updatedTopics,
      currentPlayerId: null,
      currentTopicId: null,
      currentScore: null,
      activeSpin: null,
      timerStatus: 'IDLE',
      timerEndAt: null,
      timerRemainingMs: 60000,
      history: [
        ...roomState.history,
        {
          round: roomState.round,
          playerId: currentPlayer.id,
          playerName: currentPlayer.name,
          topicId: currentTopic.id,
          topicText: currentTopic.text,
          score: roomState.currentScore ?? undefined,
          completedAt: Date.now(),
        },
      ],
    });
  };

  const handleRestorePlayer = (playerId: string) => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      players: roomState.players.map((p) => (p.id === playerId ? { ...p, eliminated: false } : p)),
      phase: roomState.phase === 'GAME_OVER' ? 'SPIN_PLAYER' : roomState.phase,
    });
  };

  const handleRestoreTopic = (topicId: string) => {
    if (!isHost || !roomState) return;
    commitHostState({
      ...roomState,
      topics: roomState.topics.map((t) => (t.id === topicId ? { ...t, eliminated: false } : t)),
      phase: roomState.phase === 'GAME_OVER' ? 'SPIN_PLAYER' : roomState.phase,
    });
  };

  const handleResetPool = () => {
    if (!isHost || !roomState) return;
    setSpinLandedAt(null);
    commitHostState({
      ...roomState,
      phase: 'SPIN_PLAYER',
      players: roomState.players.map((p) => ({ ...p, eliminated: false })),
      topics: roomState.topics.map((t) => ({ ...t, eliminated: false })),
      currentPlayerId: null,
      currentTopicId: null,
      activeSpin: null,
    });
    setDrawerOpen(false);
  };

  const handleSpinComplete = useCallback(() => {
    if (roomStateRef.current?.activeSpin) {
      setSpinLandedAt(roomStateRef.current.activeSpin.startedAt);
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.6 },
      });
    }
  }, []);

  // Join Modal if opened via shared link without identity
  if (!identity) {
    return (
      <div className="min-h-screen bg-[#F6F4EF] flex items-center justify-center px-4">
        <form
          onSubmit={handleJoinSubmit}
          className="w-full max-w-md border-[3px] border-[#181818] bg-white p-6 shadow-[6px_6px_0px_#7A1B29]"
        >
          <span className="inline-block border-2 border-[#181818] bg-[#FDEFA8] px-2.5 py-1 font-mono-tech text-xs font-bold uppercase tracking-wider -rotate-2 mb-3">
            ROOM {roomCode}
          </span>
          <h1 className="font-display text-2xl font-black uppercase text-[#181818]">
            MASUKKAN NAMAMU
          </h1>
          <p className="mt-1 font-body text-sm font-medium text-[#6B655C]">
            Kamu diundang ke One Minute Challenge. Masukkan nama tampilanmu untuk bergabung.
          </p>
          <input
            type="text"
            value={joinNameInput}
            onChange={(e) => setJoinNameInput(e.target.value)}
            placeholder="Nama kamu..."
            maxLength={24}
            autoFocus
            className="mt-4 w-full border-2 border-[#181818] bg-[#F6F4EF] px-3.5 py-3 font-body text-base font-semibold text-[#181818] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="mt-4 w-full border-[3px] border-[#181818] bg-[#7A1B29] py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] cursor-pointer"
          >
            Gabung Sekarang
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F4EF] flex flex-col">
      {/* Top Bar */}
      <header className="border-b-[3px] border-[#181818] bg-white px-4 py-3">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="border-2 border-[#181818] bg-[#F6F4EF] p-2 hover:bg-[#FDEFA8] cursor-pointer"
              title="Kembali ke Beranda"
            >
              <Home className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-lg font-extrabold tracking-widest text-[#181818]">
                  {roomCode}
                </span>
                <span
                  className={`border border-[#181818] px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                    isHost ? 'bg-[#7A1B29] text-white' : 'bg-[#FDEFA8] text-[#181818]'
                  }`}
                >
                  {isHost ? 'HOST' : 'PESERTA'}
                </span>
                {roomState && (
                  <span className="border border-[#181818] bg-[#F3E5D8] px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase">
                    RONDE {String(roomState.round).padStart(2, '0')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleCopy('CODE')}
              className="flex items-center gap-1.5 border-2 border-[#181818] bg-white px-3 py-1.5 font-mono-tech text-xs font-bold uppercase hover:bg-[#FDEFA8] cursor-pointer"
            >
              {copiedType === 'CODE' ? <Check className="w-3.5 h-3.5 text-[#7A1B29]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedType === 'CODE' ? 'Tersalin' : 'Salin Kode'}
            </button>
            <button
              onClick={() => handleCopy('LINK')}
              className="flex items-center gap-1.5 border-2 border-[#181818] bg-white px-3 py-1.5 font-mono-tech text-xs font-bold uppercase hover:bg-[#FDEFA8] cursor-pointer"
            >
              {copiedType === 'LINK' ? <Check className="w-3.5 h-3.5 text-[#7A1B29]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedType === 'LINK' ? 'Tersalin' : 'Salin Link'}
            </button>

            <div
              className={`flex items-center gap-1.5 border-2 border-[#181818] px-2.5 py-1.5 font-mono-tech text-xs font-bold uppercase ${
                isConnected ? 'bg-[#FDEFA8]' : 'bg-[#E5E0D5]'
              }`}
              title={isConnected ? 'Terhubung ke Realtime' : 'Menghubungkan...'}
            >
              {isConnected ? <Wifi className="w-3.5 h-3.5 text-[#181818]" /> : <WifiOff className="w-3.5 h-3.5 text-[#6B655C]" />}
              <span className="hidden sm:inline">{isConnected ? 'LIVE' : 'SYNC...'}</span>
            </div>

            <div className="flex items-center gap-1.5 border-2 border-[#181818] bg-white px-2.5 py-1.5 font-mono-tech text-xs font-bold">
              <Users className="w-3.5 h-3.5" />
              <span>{roomState?.players.length || 0}</span>
            </div>

            <button
              onClick={handleToggleMute}
              className="border-2 border-[#181818] bg-white p-1.5 hover:bg-[#FDEFA8] cursor-pointer"
              title={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#7A1B29]" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {isHost && (
              <button
                onClick={() => setDrawerOpen(true)}
                className="flex items-center gap-1.5 border-2 border-[#181818] bg-[#181818] px-3 py-1.5 font-mono-tech text-xs font-bold uppercase text-[#FDEFA8] cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Panel
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
        {!roomState ? (
          <div className="border-[3px] border-[#181818] bg-white p-10 text-center shadow-[5px_5px_0px_#181818]">
            <p className="font-display text-xl font-black uppercase text-[#181818]">
              MENGHUBUNGKAN KE ROOM {roomCode}...
            </p>
            <p className="mt-2 font-body text-sm font-medium text-[#6B655C]">
              Menunggu sinkronisasi state dari Host. Pastikan Host sedang membuka room ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Stage Area (8 cols) */}
            <div className="lg:col-span-8 space-y-6">
              {roomState.phase === 'LOBBY' && (
                <div className="border-[3px] border-[#181818] bg-white p-6 shadow-[6px_6px_0px_#181818]">
                  <span className="inline-block border-2 border-[#181818] bg-[#FDEFA8] px-3 py-1 font-mono-tech text-xs font-bold uppercase tracking-wider -rotate-1 mb-3">
                    LOBI PERSIAPAN
                  </span>
                  <h1 className="font-display text-3xl sm:text-4xl font-black uppercase tracking-tight text-[#181818]">
                    SIAP UNTUK <span className="text-[#7A1B29]">GACHA?</span>
                  </h1>
                  <p className="mt-2 font-body text-base font-medium text-[#6B655C]">
                    Bagikan kode room <strong className="font-mono-tech text-[#181818]">{roomCode}</strong> kepada peserta.
                    Sambil menunggu, semua orang bisa menambahkan topik tantangan di bawah ini!
                  </p>

                  {isHost ? (
                    <div className="mt-6">
                      <button
                        onClick={handleStartGacha}
                        disabled={activePlayers.length === 0 || activeTopics.length === 0}
                        className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#7A1B29] px-6 py-3.5 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Mulai Gacha ({activePlayers.length} Peserta • {activeTopics.length} Topik)
                      </button>
                    </div>
                  ) : (
                    <div className="mt-6 border-2 border-[#181818] bg-[#F6F4EF] px-4 py-3 font-mono-tech text-xs font-bold uppercase text-[#181818]">
                      Menunggu Host memulai permainan...
                    </div>
                  )}
                </div>
              )}

              {roomState.phase === 'SPIN_PLAYER' && (
                <div className="border-[3px] border-[#181818] bg-white p-6 shadow-[6px_6px_0px_#181818] text-center">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="border-2 border-[#181818] bg-[#FDEFA8] px-3 py-1 font-mono-tech text-xs font-bold uppercase -rotate-1">
                      TAHAP 1: PILIH PESERTA
                    </span>
                    <span className="font-mono-tech text-xs font-bold uppercase text-[#6B655C]">
                      {activePlayers.length} PESERTA TERSISA
                    </span>
                  </div>

                  <SpinWheel
                    items={activePlayers.map((p) => ({ id: p.id, label: p.name }))}
                    activeSpin={roomState.activeSpin?.type === 'PLAYER' ? roomState.activeSpin : null}
                    onSpinComplete={handleSpinComplete}
                  />

                  {isSpinFinished && currentPlayer && (
                    <div className="mt-6 border-[3px] border-[#181818] bg-[#FDEFA8] p-5 shadow-[4px_4px_0px_#7A1B29]">
                      <p className="font-mono-tech text-xs font-bold uppercase tracking-widest text-[#181818]">
                        PEMBICARA TERPILIH
                      </p>
                      <h2 className="mt-1 font-display text-3xl sm:text-4xl font-black uppercase text-[#7A1B29]">
                        {currentPlayer.name}
                      </h2>
                    </div>
                  )}

                  {isHost && (
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      {!roomState.activeSpin && (
                        <button
                          onClick={handleSpinPlayer}
                          className="border-[3px] border-[#181818] bg-[#7A1B29] px-6 py-3.5 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] hover:-translate-x-[1px] hover:-translate-y-[1px] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-transform duration-100 cursor-pointer"
                        >
                          Spin Peserta
                        </button>
                      )}

                      {isSpinFinished && (
                        <>
                          <button
                            onClick={handleSpinPlayer}
                            className="flex items-center gap-2 border-[3px] border-[#181818] bg-white px-5 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#181818] shadow-[4px_4px_0px_#181818] cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            Spin Ulang
                          </button>
                          <button
                            onClick={handleProceedToTopicSpin}
                            className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#181818] px-6 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#FDEFA8] shadow-[4px_4px_0px_#7A1B29] cursor-pointer"
                          >
                            Lanjut Spin Topik
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {roomState.phase === 'SPIN_TOPIC' && (
                <div className="border-[3px] border-[#181818] bg-white p-6 shadow-[6px_6px_0px_#181818] text-center">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="border-2 border-[#181818] bg-[#7A1B29] px-3 py-1 font-mono-tech text-xs font-bold uppercase text-white -rotate-1">
                      PEMBICARA: {currentPlayer?.name || '-'}
                    </span>
                    <span className="font-mono-tech text-xs font-bold uppercase text-[#6B655C]">
                      {activeTopics.length} TOPIK TERSISA
                    </span>
                  </div>

                  <SpinWheel
                    items={activeTopics.map((t, i) => ({ id: t.id, label: `#${i + 1} ${t.text}` }))}
                    activeSpin={roomState.activeSpin?.type === 'TOPIC' ? roomState.activeSpin : null}
                    onSpinComplete={handleSpinComplete}
                  />

                  {isSpinFinished && currentTopic && (
                    <div className="mt-6 border-[3px] border-[#181818] bg-[#FDEFA8] p-5 text-left shadow-[4px_4px_0px_#7A1B29]">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono-tech text-xs font-bold uppercase tracking-widest text-[#181818]">
                          TOPIK TERPILIH
                        </span>
                        <span className="border border-[#181818] bg-white px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase">
                          {currentTopic.category}
                        </span>
                      </div>
                      <p className="font-body text-lg sm:text-xl font-bold text-[#181818]">
                        &ldquo;{currentTopic.text}&rdquo;
                      </p>
                    </div>
                  )}

                  {isHost && (
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      {!roomState.activeSpin && (
                        <button
                          onClick={handleSpinTopic}
                          className="border-[3px] border-[#181818] bg-[#7A1B29] px-6 py-3.5 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] cursor-pointer"
                        >
                          Spin Topik
                        </button>
                      )}

                      {isSpinFinished && (
                        <>
                          <button
                            onClick={handleSpinTopic}
                            className="flex items-center gap-2 border-[3px] border-[#181818] bg-white px-5 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#181818] shadow-[4px_4px_0px_#181818] cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            Spin Ulang Topik
                          </button>
                          <button
                            onClick={handleReadyTimer}
                            className="flex items-center gap-2 border-[3px] border-[#181818] bg-[#181818] px-6 py-3 font-mono-tech text-sm font-bold uppercase tracking-wider text-[#FDEFA8] shadow-[4px_4px_0px_#7A1B29] cursor-pointer"
                          >
                            Siap Mulai 1 Menit
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {roomState.phase === 'CHALLENGE_TIMER' && currentPlayer && currentTopic && (
                <ChallengeTimer
                  playerName={currentPlayer.name}
                  topicText={currentTopic.text}
                  topicCategory={currentTopic.category}
                  timerStatus={roomState.timerStatus}
                  timerDurationMs={roomState.timerDurationMs}
                  timerEndAt={roomState.timerEndAt}
                  timerRemainingMs={roomState.timerRemainingMs}
                  clockOffsetMs={clockOffsetMs}
                  isHost={isHost}
                  currentScore={roomState.currentScore}
                  onSelectScore={handleSelectScore}
                  onStart={handleStartTimer}
                  onPause={handlePauseTimer}
                  onResume={handleResumeTimer}
                  onReset={handleResetTimer}
                  onCompleteRound={handleCompleteRound}
                  onTimerFinish={handleTimerFinish}
                />
              )}

              {roomState.phase === 'GAME_OVER' && (
                <div className="border-[3px] border-[#181818] bg-white p-8 text-center shadow-[6px_6px_0px_#7A1B29]">
                  <span className="inline-block border-2 border-[#181818] bg-[#FDEFA8] px-3 py-1 font-mono-tech text-xs font-bold uppercase -rotate-2 mb-3">
                    SESI SELESAI
                  </span>
                  <h2 className="font-display text-3xl sm:text-4xl font-black uppercase text-[#181818]">
                    SEMUA RONDE <span className="text-[#7A1B29]">SELESAI!</span>
                  </h2>
                  <p className="mt-2 font-body text-base font-medium text-[#6B655C]">
                    Semua peserta atau topik telah habis. Berikut hasil nilai masing-masing presenter!
                  </p>

                  {roomState.history.length > 0 && (
                    <div className="mt-6 text-left space-y-3">
                      <h3 className="font-mono-tech text-xs font-bold uppercase tracking-widest text-[#181818]">
                        PAPAN NILAI AKHIR
                      </h3>
                      {roomState.history.map((item) => {
                        const category = getScoreCategory(item.score);
                        return (
                          <div
                            key={`${item.round}-${item.completedAt}`}
                            className="flex items-center justify-between gap-4 border-2 border-[#181818] bg-[#F6F4EF] p-3.5 shadow-[3px_3px_0px_#181818]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="border border-[#181818] bg-white px-1.5 py-0.5 font-mono-tech text-[10px] font-bold">
                                  R{String(item.round).padStart(2, '0')}
                                </span>
                                <span className="font-display text-base font-black uppercase text-[#7A1B29] truncate">
                                  {item.playerName}
                                </span>
                                {category && (
                                  <span
                                    className={`border border-[#181818] px-1.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${category.badgeBg} ${category.badgeText}`}
                                  >
                                    {category.label}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 font-body text-xs font-semibold text-[#181818]/80 line-clamp-2">
                                &ldquo;{item.topicText}&rdquo;
                              </p>
                              {category && (
                                <p className="mt-1 font-body text-[11px] font-medium text-[#6B655C]">
                                  {category.description}
                                </p>
                              )}
                            </div>
                            <div className="shrink-0 border-2 border-[#181818] bg-[#FDEFA8] px-3 py-2 text-center min-w-[72px]">
                              <div className="font-mono-tech text-xl font-extrabold text-[#181818] leading-none">
                                {item.score !== undefined ? item.score : '-'}
                              </div>
                              <div className="font-mono-tech text-[9px] font-bold uppercase text-[#6B655C] mt-0.5">
                                NILAI
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {isHost && (
                    <button
                      onClick={handleResetPool}
                      className="mt-6 inline-flex items-center gap-2 border-[3px] border-[#181818] bg-[#7A1B29] px-6 py-3.5 font-mono-tech text-sm font-bold uppercase tracking-wider text-white shadow-[4px_4px_0px_#181818] cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reset Pool &amp; Main Lagi
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right / Roster & Topic Bank (4 cols) */}
            <div className="lg:col-span-4 space-y-6">
              {/* Tambah Topik */}
              <form
                onSubmit={handleAddTopic}
                className="border-[3px] border-[#181818] bg-white p-4 shadow-[4px_4px_0px_#181818]"
              >
                <h3 className="font-display text-sm font-black uppercase tracking-tight text-[#181818] mb-3">
                  TAMBAH TOPIK BARU
                </h3>
                <textarea
                  value={topicText}
                  onChange={(e) => setTopicText(e.target.value)}
                  placeholder="Tulis topik tantangan..."
                  rows={2}
                  maxLength={160}
                  className="w-full border-2 border-[#181818] bg-[#F6F4EF] p-2.5 font-body text-sm font-semibold text-[#181818] focus:bg-white focus:outline-none"
                />
                <div className="mt-2 flex items-center gap-2">
                  <select
                    value={topicCategory}
                    onChange={(e) => setTopicCategory(e.target.value as TopicCategory)}
                    className="flex-1 border-2 border-[#181818] bg-[#F6F4EF] px-2.5 py-2 font-mono-tech text-xs font-bold uppercase text-[#181818]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="flex items-center gap-1 border-2 border-[#181818] bg-[#FDEFA8] px-3 py-2 font-mono-tech text-xs font-bold uppercase text-[#181818] hover:bg-[#7A1B29] hover:text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Kirim
                  </button>
                </div>
              </form>

              {/* Daftar Peserta */}
              <div className="border-[3px] border-[#181818] bg-white p-4 shadow-[4px_4px_0px_#181818]">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-black uppercase tracking-tight text-[#181818]">
                    PESERTA ({roomState.players.length})
                  </h3>
                  <span className="font-mono-tech text-[11px] font-bold text-[#6B655C]">
                    {activePlayers.length} AKTIF
                  </span>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {roomState.players.map((p) => {
                    const isOnline = onlineIds.has(p.id);
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between border-2 border-[#181818] px-3 py-2 ${
                          p.eliminated ? 'bg-[#E5E0D5]' : 'bg-[#F6F4EF]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 border border-[#181818] ${
                              isOnline ? 'bg-emerald-500' : 'bg-gray-400'
                            }`}
                            title={isOnline ? 'Online' : 'Offline / Standby'}
                          />
                          <span
                            className={`truncate font-body text-sm font-bold ${
                              p.eliminated ? 'line-through opacity-50 text-[#6B655C]' : 'text-[#181818]'
                            }`}
                          >
                            {p.name}
                          </span>
                          {p.isHost && (
                            <span className="border border-[#181818] bg-[#7A1B29] px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-white">
                              HOST
                            </span>
                          )}
                        </div>
                        {isHost && !p.isHost && (
                          <button
                            onClick={() => handleRemovePlayer(p.id)}
                            className="text-[#6B655C] hover:text-[#7A1B29] cursor-pointer"
                            title="Hapus Peserta"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bank Topik */}
              <div className="border-[3px] border-[#181818] bg-white p-4 shadow-[4px_4px_0px_#181818]">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-black uppercase tracking-tight text-[#181818]">
                    BANK TOPIK ({activeTopics.length} AKTIF)
                  </h3>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {activeTopics.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-start justify-between gap-2 border-2 border-[#181818] bg-[#F6F4EF] p-2.5"
                    >
                      <div className="min-w-0">
                        <span className="inline-block border border-[#181818] bg-[#FDEFA8] px-1.5 py-0.5 font-mono-tech text-[9px] font-bold uppercase mb-1">
                          {t.category}
                        </span>
                        <p className="font-body text-xs font-semibold text-[#181818] leading-snug">
                          {t.text}
                        </p>
                      </div>
                      {isHost && (
                        <button
                          onClick={() => handleDeleteTopic(t.id)}
                          className="shrink-0 text-[#6B655C] hover:text-[#7A1B29] cursor-pointer"
                          title="Hapus Topik"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {isHost && roomState && (
        <HostUtilityDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          history={roomState.history}
          eliminatedPlayers={eliminatedPlayers}
          eliminatedTopics={eliminatedTopics}
          onRestorePlayer={handleRestorePlayer}
          onRestoreTopic={handleRestoreTopic}
          onResetPool={handleResetPool}
        />
      )}
    </div>
  );
};

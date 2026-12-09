import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Brain,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Footprints,
  Globe,
  Hand,
  Heart,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  Volume2,
  VolumeX,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  AVATAR_ANIMATIONS,
  AVATAR_BASE_MODELS,
  PET_SPECIES_MAP,
} from '../data/characterCatalogs';
import { useZynora } from '../context/ZynoraContext';
import {
  DuoSanctuary3D,
  type DuoSanctuary3DHandle,
} from '../components/three/DuoSanctuary3D';
import { Button } from '../components/ui/Button';
import type {
  AvatarAnimationId,
  PetMemoryRecord,
  PetMotionId,
} from '../types/characters';

const PET_MOTION_CONTROLS: { id: PetMotionId; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'wave', label: 'Wave' },
  { id: 'happy', label: 'Happy' },
  { id: 'sit', label: 'Sit' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'dance', label: 'Dance' },
  { id: 'talk', label: 'Talk' },
];

const MEMORY_CATEGORIES: { id: PetMemoryRecord['category']; label: string }[] = [
  { id: 'Preference', label: 'Preference' },
  { id: 'Creative Style', label: 'Creative Style' },
  { id: 'Personal Note', label: 'Personal Note' },
];

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function MyPetPage() {
  const navigate = useNavigate();
  const {
    userAvatar,
    aiPet,
    petMemories,
    petAnimation,
    conversation,
    petChatStatus,
    petChatLoading,
    petChatError,
    sendPetMessage,
    retryLastPetMessage,
    dismissPetChatError,
    clearPetConversation,
    refreshPetChatStatus,
    saveUserAvatarProfile,
    saveAiPetProfile,
    addApprovedPetMemory,
    editApprovedPetMemory,
    removeApprovedPetMemory,
    clearApprovedPetMemories,
    showToast,
  } = useZynora();

  const duoRef = useRef<DuoSanctuary3DHandle | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const lastSpokenMsgIdRef = useRef<string | null>(null);

  const [rightTab, setRightTab] = useState<'chat' | 'memory'>('chat');
  const [avatarAnim, setAvatarAnim] = useState<AvatarAnimationId>(
    userAvatar.animationPreferences.defaultIdle || 'idle'
  );
  const [petMotion, setPetMotion] = useState<PetMotionId>('idle');
  const [petFollowing, setPetFollowing] = useState(true);
  const [duoEventNote, setDuoEventNote] = useState<string>(
    'Click anywhere on the sanctuary floor to walk your Personal Avatar.'
  );

  // Chat & Voice state
  const [messageInput, setMessageInput] = useState('');
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [isSpeakingTts, setIsSpeakingTts] = useState(false);

  // Private Memory state
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryCategory, setNewMemoryCategory] =
    useState<PetMemoryRecord['category']>('Preference');
  const [savingMemory, setSavingMemory] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryDraft, setEditingMemoryDraft] = useState('');
  const [confirmClearMemory, setConfirmClearMemory] = useState(false);

  const speciesSpec = PET_SPECIES_MAP[aiPet.species];
  const avatarBaseSpec =
    AVATAR_BASE_MODELS.find((m) => m.id === userAvatar.modelId) ?? AVATAR_BASE_MODELS[0];
  const showPetBesideAvatar = userAvatar.animationPreferences.showPetBesideAvatar;
  const approvedMemoriesCount = petMemories.filter((m) => m.userApproved).length;

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
      : undefined;
  const voiceInputSupported = typeof SpeechRecognitionCtor === 'function';
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const suggestedStarters = useMemo(
    () => [
      `Hey ${aiPet.petName}, introduce yourself!`,
      'Open Avatar Studio',
      'Open Pet Studio',
      'Wave hello',
      'Write a short sci-fi story',
      'Take me to my 3D home',
    ],
    [aiPet.petName]
  );

  useEffect(() => {
    void refreshPetChatStatus();
  }, [refreshPetChatStatus]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [conversation, petChatLoading, petChatError]);

  // Sync Gemini tool animation commands to the independent AI Pet rig
  useEffect(() => {
    if (!petAnimation.seq) return;
    const cmd = petAnimation.command;
    if (cmd === 'follow') {
      setPetFollowing(true);
      setPetMotion('happy');
      setDuoEventNote(`${aiPet.petName} is now following ${userAvatar.displayName}.`);
      return;
    }
    if (cmd === 'stop') {
      setPetFollowing(false);
      setPetMotion('idle');
      setDuoEventNote(`${aiPet.petName} stopped following and is standing by.`);
      return;
    }
    const map: Record<string, PetMotionId> = {
      idle: 'idle',
      walk: 'walk',
      run: 'run',
      jump: 'jump',
      wave: 'wave',
      sit: 'sit',
      sleep: 'sleep',
      celebrate: 'celebrate',
      think: 'think',
      listen: 'listen',
    };
    const mapped = map[cmd];
    if (mapped) {
      setPetMotion(mapped);
    }
  }, [petAnimation, aiPet.petName, userAvatar.displayName]);

  // Sync AI Pet thinking & talking animation with live Gemini streaming & TTS
  useEffect(() => {
    if (isSpeakingTts) {
      setPetMotion('talk');
      return;
    }
    if (petChatLoading) {
      const last = conversation[conversation.length - 1];
      if (last && last.sender === 'pet' && last.text.length > 0) {
        setPetMotion('talk');
      } else {
        setPetMotion('think');
      }
      return;
    }
    if (!isRecording && (petMotion === 'think' || petMotion === 'talk')) {
      setPetMotion('idle');
    }
  }, [petChatLoading, conversation, isSpeakingTts, isRecording, petMotion]);

  // Optional TTS spoken replies synchronized with pet talking animation
  useEffect(() => {
    if (!ttsEnabled || !ttsSupported || petChatLoading) return;
    const last = conversation[conversation.length - 1];
    if (!last || last.sender !== 'pet' || !last.text.trim()) return;
    if (lastSpokenMsgIdRef.current === last.id) return;

    lastSpokenMsgIdRef.current = last.id;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(last.text);
      utterance.rate = aiPet.personality === 'Calm' ? 0.94 : aiPet.personality === 'Playful' ? 1.08 : 1.0;
      utterance.pitch = aiPet.personality === 'Funny' ? 1.08 : 1.0;
      utterance.onstart = () => setIsSpeakingTts(true);
      utterance.onend = () => {
        setIsSpeakingTts(false);
        setPetMotion('idle');
      };
      utterance.onerror = () => {
        setIsSpeakingTts(false);
        setPetMotion('idle');
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeakingTts(false);
    }
  }, [conversation, petChatLoading, ttsEnabled, ttsSupported, aiPet.personality]);

  // Clean up speech recognition & TTS on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = () => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingTts(false);
    setPetMotion('idle');
  };

  const toggleShowPetBesideAvatar = async () => {
    const nextShow = !showPetBesideAvatar;
    await saveUserAvatarProfile({
      ...userAvatar,
      animationPreferences: {
        ...userAvatar.animationPreferences,
        showPetBesideAvatar: nextShow,
      },
    });
    setDuoEventNote(
      nextShow
        ? `${aiPet.petName} joined ${userAvatar.displayName} in the sanctuary.`
        : `${aiPet.petName} is temporarily hidden — toggle back anytime.`
    );
  };

  const toggleVoiceInput = () => {
    if (!voiceInputSupported) {
      setVoiceNote(
        'Browser speech recognition is unavailable here. Type your message directly below.'
      );
      return;
    }

    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      setPetMotion('idle');
      return;
    }

    try {
      stopSpeaking();
      const Ctor = SpeechRecognitionCtor as new () => BrowserSpeechRecognition;
      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0]?.transcript || '';
        }
        if (transcript.trim()) {
          setMessageInput(transcript.trim());
        }
      };
      rec.onerror = (event) => {
        setIsRecording(false);
        setPetMotion('idle');
        setVoiceNote(
          event.error === 'not-allowed'
            ? 'Microphone permission was denied by your browser.'
            : `Voice recording stopped (${event.error}).`
        );
      };
      rec.onend = () => {
        setIsRecording(false);
        setPetMotion('idle');
      };
      recognitionRef.current = rec;
      setVoiceNote(null);
      setIsRecording(true);
      setPetMotion('listen');
      rec.start();
    } catch {
      setIsRecording(false);
      setVoiceNote('Unable to start browser voice recognition.');
    }
  };

  const handleSendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = messageInput.trim();
    if (!trimmed || petChatLoading) return;
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }
    stopSpeaking();
    setMessageInput('');
    setAvatarAnim('talk');
    const ok = await sendPetMessage(trimmed);
    setAvatarAnim('idle');
    if (!ok) {
      setMessageInput(trimmed);
    }
  };

  const handleAddMemory = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newMemoryText.trim();
    if (trimmed.length < 3 || savingMemory) return;
    setSavingMemory(true);
    const ok = await addApprovedPetMemory(trimmed, newMemoryCategory);
    setSavingMemory(false);
    if (ok) {
      setNewMemoryText('');
    }
  };

  const handleToggleMemoryEnabled = async () => {
    const nextEnabled = !aiPet.memorySettings.enabled;
    await saveAiPetProfile({
      ...aiPet,
      memorySettings: {
        ...aiPet.memorySettings,
        enabled: nextEnabled,
      },
    });
    showToast(
      nextEnabled
        ? `Private memory enabled for ${aiPet.petName}.`
        : `Private memory paused for ${aiPet.petName}.`
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: Personal Duo 3D Sanctuary (Independent Avatar + Independent AI Pet) */}
      <section className="xl:col-span-7 space-y-4">
        <div className="rounded-2xl zynora-surface overflow-hidden">
          {/* Header with clear dual-character separation */}
          <div className="px-5 py-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                  {userAvatar.displayName} &amp; {aiPet.petName}
                </h2>
                <span className="text-[11px] font-mono text-[#22D3EE]">
                  Personal Duo Sanctuary
                </span>
              </div>
              <p className="text-xs text-[#95A0BF] mt-0.5">
                Avatar: {avatarBaseSpec.name} · AI Pet: {speciesSpec.name} ({aiPet.personality})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => navigate('/avatar')}>
                <UserRound className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                <span>Avatar Studio</span>
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/pet-studio')}>
                <Wand2 className="w-3.5 h-3.5 text-[#A78BFA]" aria-hidden="true" />
                <span>Pet Studio</span>
              </Button>
              <Button size="sm" onClick={() => navigate('/world')}>
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>3D Home</span>
              </Button>
            </div>
          </div>

          {/* Live 3D Duo Sanctuary */}
          <DuoSanctuary3D
            ref={duoRef}
            avatar={userAvatar}
            pet={aiPet}
            showPetBesideAvatar={showPetBesideAvatar}
            avatarAnimation={avatarAnim}
            petMotion={petMotion}
            petFollowing={petFollowing}
            onAvatarAnimChange={setAvatarAnim}
            onPetMotionChange={setPetMotion}
            onDuoEvent={setDuoEventNote}
            className="h-[400px] sm:h-[470px] w-full"
          />

          {/* Compact Duo Status Bar (below canvas — zero WebGL overlay) */}
          <div className="px-5 py-3 border-t border-white/[0.07] bg-[#0B0E1D] flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-[#C5CEE8]">{duoEventNote}</p>
            <span className="font-mono text-[11px] text-[#7E89A9]">
              Drag to orbit · Scroll to zoom · Click floor to walk Avatar
            </span>
          </div>
        </div>

        {/* Independent Duo, Avatar, and AI Pet Controls */}
        <div className="rounded-2xl zynora-surface p-5 space-y-4">
          {/* Duo Interactions Row */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9BA6C5]">
                Duo Interactions
              </h3>
              <button
                type="button"
                onClick={() => duoRef.current?.resetCamera()}
                className="inline-flex items-center gap-1 text-[11px] text-[#8D98B7] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset View</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void toggleShowPetBesideAvatar()}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  showPetBesideAvatar
                    ? 'bg-[#22D3EE]/15 border-[#22D3EE]/45 text-white'
                    : 'bg-[#090C18] border-white/[0.09] text-[#A2ADC9] hover:text-white'
                }`}
              >
                {showPetBesideAvatar ? (
                  <Eye className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{showPetBesideAvatar ? 'Pet Beside Avatar: On' : 'Pet Hidden'}</span>
              </button>

              <button
                type="button"
                disabled={!showPetBesideAvatar}
                onClick={() => {
                  const next = !petFollowing;
                  setPetFollowing(next);
                  setDuoEventNote(
                    next
                      ? `${aiPet.petName} is following ${userAvatar.displayName}.`
                      : `${aiPet.petName} stopped following.`
                  );
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
                  petFollowing
                    ? 'bg-[#7C5CFF]/20 border-[#7C5CFF] text-white'
                    : 'bg-[#090C18] border-white/[0.09] text-[#A2ADC9] hover:text-white'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{petFollowing ? 'Following Avatar' : 'Follow Avatar'}</span>
              </button>

              <button
                type="button"
                disabled={!showPetBesideAvatar}
                onClick={() => duoRef.current?.triggerApproachGreet()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#090C18] border border-white/[0.09] text-[#D8DFF2] hover:border-[#22D3EE]/60 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                <Hand className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                <span>Approach &amp; Greet</span>
              </button>

              <button
                type="button"
                disabled={!showPetBesideAvatar}
                onClick={() => duoRef.current?.triggerSyncedDance()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#090C18] border border-white/[0.09] text-[#D8DFF2] hover:border-[#7C5CFF]/60 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                <Music className="w-3.5 h-3.5 text-[#A78BFA]" aria-hidden="true" />
                <span>Synced Dance</span>
              </button>

              <button
                type="button"
                disabled={!showPetBesideAvatar}
                onClick={() => duoRef.current?.triggerPetAffection()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-[#090C18] border border-white/[0.09] text-[#D8DFF2] hover:border-rose-400/50 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                <Heart className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                <span>Cheer Together</span>
              </button>
            </div>
          </div>

          {/* Separate Avatar & Pet Animation Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.07]">
            <div className="space-y-2">
              <p className="text-xs font-medium text-white flex items-center gap-1.5">
                <UserRound className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                <span>{userAvatar.displayName} (Your Avatar)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_ANIMATIONS.map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => setAvatarAnim(anim.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      avatarAnim === anim.id
                        ? 'bg-[#22D3EE]/20 border-[#22D3EE] text-white'
                        : 'bg-[#090C18] border-white/[0.08] text-[#9AA5C4] hover:text-white'
                    }`}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" aria-hidden="true" />
                <span>{aiPet.petName} (Your AI Pet)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PET_MOTION_CONTROLS.map((motion) => (
                  <button
                    key={motion.id}
                    type="button"
                    disabled={!showPetBesideAvatar}
                    onClick={() => setPetMotion(motion.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
                      petMotion === motion.id
                        ? 'bg-[#7C5CFF]/25 border-[#7C5CFF] text-white'
                        : 'bg-[#090C18] border-white/[0.08] text-[#9AA5C4] hover:text-white'
                    }`}
                  >
                    {motion.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Real Gemini AI Pet Engine + Voice + User-Controlled Private Memory */}
      <section className="xl:col-span-5 rounded-2xl zynora-surface flex flex-col h-[710px] overflow-hidden">
        {/* Top Tab Switcher */}
        <div className="px-5 pt-4 pb-3 border-b border-white/[0.07] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-white truncate">
                {aiPet.petName} · {aiPet.personality} {speciesSpec.name}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#8D98B7] tabular-nums">
                {!petChatStatus.checked
                  ? 'Checking Gemini backend...'
                  : petChatStatus.configured
                    ? `Live Gemini · ${petChatStatus.model}${
                        petChatStatus.rateLimit
                          ? ` · ${petChatStatus.rateLimit.remaining}/${petChatStatus.rateLimit.limit} left`
                          : ''
                      }`
                    : 'GEMINI_API_KEY missing · Configure in Settings > Secrets'}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={!ttsSupported}
                onClick={() => {
                  const next = !ttsEnabled;
                  setTtsEnabled(next);
                  if (!next) stopSpeaking();
                  showToast(
                    next
                      ? `Spoken voice replies enabled for ${aiPet.petName}.`
                      : 'Spoken voice replies muted.'
                  );
                }}
                title={ttsEnabled ? 'Mute spoken replies' : 'Enable spoken replies'}
                aria-label={ttsEnabled ? 'Mute spoken replies' : 'Enable spoken replies'}
                className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-35 ${
                  ttsEnabled
                    ? 'bg-[#22D3EE]/15 border-[#22D3EE]/50 text-[#22D3EE]'
                    : 'border-transparent text-[#8D98B7] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              {rightTab === 'chat' && conversation.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearChat(true)}
                  disabled={petChatLoading}
                  aria-label="Clear conversation history"
                  title="Clear conversation"
                  className="p-2 rounded-lg text-[#8D98B7] hover:text-rose-300 hover:bg-white/[0.06] transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#090C18] p-1 border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setRightTab('chat')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                rightTab === 'chat'
                  ? 'bg-[#7C5CFF] text-white'
                  : 'text-[#9BA6C5] hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI Chat &amp; Voice</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('memory')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                rightTab === 'memory'
                  ? 'bg-[#7C5CFF] text-white'
                  : 'text-[#9BA6C5] hover:text-white'
              }`}
            >
              <Brain className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Private Memory ({approvedMemoriesCount}/{petMemories.length})
              </span>
            </button>
          </div>
        </div>

        {/* TAB 1: LIVE GEMINI CHAT & PUSH-TO-TALK VOICE */}
        {rightTab === 'chat' && (
          <>
            {confirmClearChat && (
              <div className="mx-4 mt-3 rounded-xl bg-rose-500/10 border border-rose-400/35 p-3 flex items-center justify-between gap-2 text-xs">
                <span className="text-rose-100">Clear this conversation history?</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(false)}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-[#D8DFF2] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      clearPetConversation();
                      setConfirmClearChat(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-500 text-white hover:bg-rose-400 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {conversation.length === 0 && !petChatLoading && (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2.5">
                  <p className="font-display text-base font-semibold text-white">
                    Talk with {aiPet.petName}
                  </p>
                  <p className="text-xs leading-relaxed text-[#8D98B7] max-w-xs">
                    {aiPet.petName} responds live via Gemini using its{' '}
                    <span className="text-[#22D3EE]">{aiPet.personality}</span> personality,{' '}
                    {speciesSpec.name} identity, and your approved private memories.
                  </p>
                </div>
              )}

              {conversation.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {msg.toolActivities && msg.toolActivities.length > 0 && (
                    <div className="mb-1.5 flex flex-wrap gap-1.5 max-w-[92%]">
                      {msg.toolActivities.map((act, idx) => (
                        <span
                          key={`${msg.id}-tool-${idx}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#22D3EE]"
                        >
                          {act.ok ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <Wrench
                              className="w-3 h-3 shrink-0 text-amber-300"
                              aria-hidden="true"
                            />
                          )}
                          <span>{act.summary}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-[#7C5CFF] text-white'
                        : 'bg-white/[0.05] border border-white/[0.08] text-[#D8DFF2]'
                    }`}
                  >
                    {msg.text || (
                      <span className="inline-flex items-center gap-2 text-xs text-[#9BA6C4]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#22D3EE]" />
                        <span>{aiPet.petName} is thinking...</span>
                      </span>
                    )}
                  </div>

                  {msg.previewCard && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          msg.previewCard?.kind === 'story'
                            ? '/create?studio=story'
                            : msg.previewCard?.kind === 'game'
                              ? '/create?studio=game'
                              : '/profile?tab=library'
                        )
                      }
                      className="mt-2 max-w-[90%] w-full text-left rounded-xl bg-[#0D1124] border border-[#22D3EE]/30 p-3 hover:border-[#22D3EE]/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {msg.previewCard.title}
                          </p>
                          <p className="text-[11px] text-[#94A0BF] truncate">
                            {msg.previewCard.subtitle}
                          </p>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#22D3EE] shrink-0" />
                      </div>
                    </button>
                  )}

                  <span className="mt-1 px-1 text-[11px] text-[#75809F] tabular-nums">
                    {msg.sender === 'user' ? userAvatar.displayName : aiPet.petName} ·{' '}
                    {msg.timestamp}
                    {msg.metrics ? ` · ${(msg.metrics.totalMs / 1000).toFixed(2)}s` : ''}
                  </span>
                </div>
              ))}

              {petChatError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-3.5 space-y-2.5 text-xs text-rose-200"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle
                      className="w-4 h-4 text-rose-300 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="leading-relaxed">{petChatError.message}</p>
                  </div>
                  <div className="flex items-center gap-2 pl-6">
                    {petChatError.failedMessage && (
                      <button
                        type="button"
                        disabled={petChatLoading}
                        onClick={() => void retryLastPetMessage()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-400/20 text-rose-100 hover:bg-rose-400/30 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={dismissPetChatError}
                      className="px-2.5 py-1 rounded-lg text-rose-200/80 hover:text-white transition-colors cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Composer + Explicit Push-to-Talk Voice Controls */}
            <div className="px-4 pt-3 pb-4 border-t border-white/[0.07] space-y-2.5 bg-[#0A0D1A]">
              {/* Explicit visible recording or TTS banner */}
              {(isRecording || isSpeakingTts || voiceNote) && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2 border ${
                    isRecording
                      ? 'bg-rose-500/15 border-rose-400/40 text-rose-100'
                      : isSpeakingTts
                        ? 'bg-[#22D3EE]/12 border-[#22D3EE]/35 text-[#CFFAFE]'
                        : 'bg-white/[0.04] border-white/[0.08] text-[#B6C0DC]'
                  }`}
                >
                  <span className="truncate">
                    {isRecording
                      ? 'Recording via microphone — click Stop when finished.'
                      : isSpeakingTts
                        ? `${aiPet.petName} is speaking aloud...`
                        : voiceNote}
                  </span>
                  {isSpeakingTts && (
                    <button
                      type="button"
                      onClick={stopSpeaking}
                      className="text-[11px] font-medium text-white underline shrink-0 cursor-pointer"
                    >
                      Stop
                    </button>
                  )}
                </div>
              )}

              {/* Suggested conversation starters */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {suggestedStarters.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={petChatLoading}
                    onClick={() => void sendPetMessage(prompt)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px] text-[#B6C0DC] hover:text-white hover:bg-white/[0.08] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={!voiceInputSupported || petChatLoading}
                  title={
                    isRecording
                      ? 'Stop voice recording'
                      : voiceInputSupported
                        ? 'Push to talk (explicit mic start/stop)'
                        : 'Voice input unavailable in this browser'
                  }
                  aria-label={isRecording ? 'Stop voice recording' : 'Start voice recording'}
                  className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-40 ${
                    isRecording
                      ? 'bg-rose-500 border-rose-400 text-white'
                      : 'bg-[#090C18] border-white/[0.11] text-[#C5CEE8] hover:text-white hover:border-[#22D3EE]/60'
                  }`}
                >
                  {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <input
                  type="text"
                  maxLength={2000}
                  disabled={petChatLoading}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Message ${aiPet.petName} (${aiPet.personality})...`}
                  aria-label={`Message ${aiPet.petName}`}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#090C18] border border-white/[0.11] px-3.5 text-sm text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none disabled:opacity-55"
                />
                <Button
                  type="submit"
                  size="md"
                  disabled={petChatLoading || !messageInput.trim()}
                  aria-label="Send message"
                >
                  {petChatLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                </Button>
              </form>
            </div>
          </>
        )}

        {/* TAB 2: PRIVATE USER-APPROVED PET MEMORY */}
        {rightTab === 'memory' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-5 border-b border-white/[0.07] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    Private Companion Memory
                  </h4>
                  <p className="mt-0.5 text-xs text-[#8D98B7] leading-relaxed">
                    Private to your account. {aiPet.petName} only uses memories you explicitly
                    approve — never stored silently or shared with other users.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={aiPet.memorySettings.enabled}
                  onClick={() => void handleToggleMemoryEnabled()}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors cursor-pointer ${
                    aiPet.memorySettings.enabled
                      ? 'bg-[#7C5CFF] border-[#7C5CFF]'
                      : 'bg-white/[0.08] border-white/[0.15]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-[3px] ${
                      aiPet.memorySettings.enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>

              {/* Add & Approve Memory Form */}
              <form onSubmit={handleAddMemory} className="space-y-2.5">
                <input
                  type="text"
                  maxLength={280}
                  value={newMemoryText}
                  onChange={(e) => setNewMemoryText(e.target.value)}
                  placeholder={`Add a fact or preference for ${aiPet.petName} to remember...`}
                  className="w-full min-h-[40px] rounded-xl bg-[#090C18] border border-white/[0.11] px-3.5 text-xs text-white placeholder:text-[#667191] focus:border-[#22D3EE] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    {MEMORY_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setNewMemoryCategory(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          newMemoryCategory === cat.id
                            ? 'bg-[#22D3EE]/15 border-[#22D3EE]/60 text-white'
                            : 'bg-[#090C18] border-white/[0.08] text-[#8D98B7] hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={savingMemory || newMemoryText.trim().length < 3}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingMemory ? 'Saving' : 'Approve & Save'}</span>
                  </Button>
                </div>
              </form>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {petMemories.length === 0 ? (
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-6 text-center space-y-1.5">
                  <p className="text-sm font-medium text-white">No saved memories yet</p>
                  <p className="text-xs text-[#8D98B7]">
                    Add preferences or creative notes above to personalize how {aiPet.petName}{' '}
                    converses with {userAvatar.displayName}.
                  </p>
                </div>
              ) : (
                petMemories.map((mem) => {
                  const isEditing = editingMemoryId === mem.memoryId;
                  return (
                    <div
                      key={mem.memoryId}
                      className={`rounded-xl border px-3.5 py-3 space-y-2 ${
                        mem.userApproved
                          ? 'bg-white/[0.03] border-white/[0.08]'
                          : 'bg-white/[0.015] border-white/[0.05] opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#22D3EE] capitalize">
                          {mem.category} · {mem.userApproved ? 'Active' : 'Paused'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              void editApprovedPetMemory(mem.memoryId, {
                                userApproved: !mem.userApproved,
                              })
                            }
                            className="px-2 py-0.5 rounded-md text-[11px] bg-white/[0.05] text-[#C5CEE8] hover:text-white cursor-pointer"
                          >
                            {mem.userApproved ? 'Pause' : 'Approve'}
                          </button>
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemoryId(mem.memoryId);
                                setEditingMemoryDraft(mem.content);
                              }}
                              aria-label="Edit memory"
                              className="p-1.5 rounded-md text-[#8D98B7] hover:text-white cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void removeApprovedPetMemory(mem.memoryId)}
                            aria-label="Delete memory"
                            className="p-1.5 rounded-md text-[#8D98B7] hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={280}
                            value={editingMemoryDraft}
                            onChange={(e) => setEditingMemoryDraft(e.target.value)}
                            className="flex-1 rounded-lg bg-[#090C18] border border-[#22D3EE]/50 px-2.5 py-1.5 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (editingMemoryDraft.trim().length >= 3) {
                                await editApprovedPetMemory(mem.memoryId, {
                                  content: editingMemoryDraft.trim(),
                                });
                              }
                              setEditingMemoryId(null);
                            }}
                            aria-label="Save memory edit"
                            className="p-1.5 rounded-lg bg-[#7C5CFF] text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs leading-relaxed text-[#D8DFF2]">{mem.content}</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {petMemories.length > 0 && (
              <div className="px-5 py-3 border-t border-white/[0.07] bg-[#0A0D1A] flex items-center justify-between gap-2">
                {confirmClearMemory ? (
                  <>
                    <span className="text-xs text-rose-200">Delete all saved memories?</span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setConfirmClearMemory(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          await clearApprovedPetMemories();
                          setConfirmClearMemory(false);
                        }}
                      >
                        Confirm Clear
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] text-[#8D98B7]">
                      Stored privately on your account
                    </span>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setConfirmClearMemory(true)}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear All</span>
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

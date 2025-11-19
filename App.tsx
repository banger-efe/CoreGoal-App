import React, { useState, useEffect, useRef, useMemo } from 'react';
import { getExerciseRecommendations } from './services/geminiService';
import { 
  ActivityType, 
  ActivityLog, 
  ActivityStatus,
  UserProfile,
  BODY_PARTS, 
  ExerciseRecommendation 
} from './types';

// --- Utility Functions ---
const generateId = () => Math.random().toString(36).substring(2, 9);
const getTodayDate = () => new Date().toISOString().split('T')[0];

const calculateCalories = (type: string, durationMin: number, weight: number, distanceKm: number = 0) => {
  let met = 1;
  const t = type.toLowerCase();
  if (t.includes('koşu') || t.includes('running')) met = 9.8;
  else if (t.includes('yürüyüş') || t.includes('walking')) met = 3.8;
  else if (t.includes('bisiklet') || t.includes('cycling')) met = 7.5;
  else if (t.includes('yüzme') || t.includes('swimming')) met = 8;
  else if (t.includes('gym') || t.includes('ağırlık')) met = 5;
  else if (t.includes('yoga') || t.includes('pilates')) met = 3;
  else met = 4;

  return Math.round((met * 3.5 * weight) / 200 * durationMin);
};

const formatTime = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sc = s % 60;
  return `${h > 0 ? h + ':' : ''}${m.toString().padStart(2, '0')}:${sc.toString().padStart(2, '0')}`;
};

const validateNonNegative = (val: number) => Math.max(0, val);
const validateWithMax = (val: number, max: number) => Math.min(max, Math.max(0, val));

// --- Constants ---
const QUOTES: Record<string, string> = {
  dashboard: "Her gün yeni bir başlangıçtır. Bugünü harika yap!",
  work: "Başarı, her gün tekrarlanan küçük çabaların toplamıdır.",
  sport: "Sağlam kafa sağlam vücutta bulunur.",
  body: "Vücudun senin tapınağındır, ona iyi bak.",
  sleep: "Uyku, en iyi meditasyondur. Zihnini dinlendir.",
  calendar: "Zamanı yöneten, hayatı yönetir.",
  analytics: "Ölçemediğin şeyi yönetemezsin.",
  manage: "Planlama, başarının yarısıdır."
};

const AMBIENT_SOUNDS = [
  { id: 'rain', name: 'Yağmur', icon: '🌧️', url: 'https://actions.google.com/sounds/v1/weather/rain_heavy_loud.ogg' },
  { id: 'fire', name: 'Şömine', icon: '🔥', url: 'https://actions.google.com/sounds/v1/ambiences/fire.ogg' },
  { id: 'white', name: 'Beyaz Gürültü', icon: '🌊', url: 'https://actions.google.com/sounds/v1/water/waves_crashing_on_rock_beach.ogg' },
];

// --- UI Components ---

const TabButton = ({ active, onClick, children, colorClass, icon }: any) => (
  <button
    onClick={onClick}
    className={`flex-1 py-3 px-2 flex flex-col md:flex-row items-center justify-center gap-2 text-sm font-medium rounded-xl transition-all duration-300 ${
      active 
        ? `${colorClass} text-white shadow-lg shadow-opacity-50 scale-105` 
        : 'bg-white/50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-750 hover:text-gray-900 dark:hover:text-gray-200'
    }`}
  >
    {icon}
    <span className="hidden md:inline">{children}</span>
  </button>
);

const Card = ({ children, className = "" }: any) => (
  <div className={`bg-white/80 dark:bg-gray-800/60 backdrop-blur-md border border-gray-200 dark:border-gray-700/50 rounded-2xl p-6 shadow-xl ${className}`}>
    {children}
  </div>
);

const Modal = ({ children, onClose }: any) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
    <div className="relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto">
      <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 dark:hover:text-white z-10">
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
      {children}
    </div>
  </div>
);

const ConfirmModal = ({ message, onConfirm, onCancel }: any) => (
  <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
    <div className="bg-white dark:bg-gray-900 border border-red-500/50 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-blob text-center">
      <div className="text-red-500 mb-4">
         <svg className="w-12 h-12 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
      </div>
      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Emin misiniz?</h3>
      <p className="text-gray-600 dark:text-gray-400 mb-6">{message}</p>
      <div className="flex gap-4 justify-center">
        <button onClick={onCancel} className="px-6 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white">İptal</button>
        <button onClick={onConfirm} className="px-6 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold">Evet</button>
      </div>
    </div>
  </div>
);

const CoreGoalLogo = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="rounded-lg">
    <rect width="40" height="40" rx="8" fill="url(#paint0_linear)" />
    <path d="M20 8C13.3726 8 8 13.3726 8 20C8 26.6274 13.3726 32 20 32C22.1122 32 24.0987 31.4487 25.8338 30.4739" stroke="white" strokeWidth="3" strokeLinecap="round"/>
    <path d="M20 14C16.6863 14 14 16.6863 14 20C14 23.3137 16.6863 26 20 26" stroke="white" strokeWidth="3" strokeLinecap="round"/>
    <circle cx="20" cy="20" r="2" fill="white"/>
    <path d="M24 16L32 8" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M27 8H32V13" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <defs>
      <linearGradient id="paint0_linear" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop stopColor="#6366F1"/>
        <stop offset="1" stopColor="#10B981"/>
      </linearGradient>
    </defs>
  </svg>
);

// --- Extracted Views to Prevent Re-renders ---

const FocusModeView = ({ 
  timerSubject, 
  timerTime, 
  isTimerActive, 
  setIsTimerActive, 
  saveTimerSession, 
  setIsFocusMode, 
  activeSoundId, 
  toggleSound,
  resetTimer 
}: any) => (
  <div className="fixed inset-0 z-[100] bg-gray-50 dark:bg-[#0f172a] flex flex-col items-center justify-center text-gray-900 dark:text-white">
    <button 
      onClick={() => setIsFocusMode(false)} 
      className="absolute top-6 right-6 p-3 bg-gray-200 dark:bg-gray-800 rounded-full text-gray-600 dark:text-gray-300 hover:scale-105 transition-transform"
      title="Çıkış Yap"
    >
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
    </button>

    <div className="text-center space-y-12 w-full max-w-4xl px-4">
      <div>
        <div className="text-xl text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-widest font-semibold">Çalışılan Konu</div>
        <h1 className="text-5xl md:text-6xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-500 pb-2">
          {timerSubject}
        </h1>
      </div>

      <div className={`text-9xl md:text-[12rem] font-mono font-bold tracking-tighter tabular-nums transition-colors ${isTimerActive ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-600'}`}>
        {formatTime(timerTime)}
      </div>

      <div className="flex items-center justify-center gap-8">
         <button 
           onClick={resetTimer}
           className="w-24 h-24 rounded-full bg-gray-300 dark:bg-gray-700 hover:bg-gray-400 dark:hover:bg-gray-600 flex items-center justify-center text-gray-800 dark:text-white text-4xl transition-all transform hover:scale-110 shadow-2xl"
           title="Sıfırla"
         >
           ↺
         </button>
         <button 
            onClick={() => setIsTimerActive(!isTimerActive)}
            className={`w-24 h-24 rounded-full flex items-center justify-center text-white text-4xl transition-all transform hover:scale-110 shadow-2xl ${isTimerActive ? 'bg-red-500 hover:bg-red-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
         >
            {isTimerActive ? '⏸' : '▶'}
         </button>
         <button 
            onClick={saveTimerSession}
            className="w-24 h-24 rounded-full bg-green-600 hover:bg-green-500 flex items-center justify-center text-white text-4xl transition-all transform hover:scale-110 shadow-2xl disabled:opacity-50 disabled:scale-100"
         >
            💾
         </button>
      </div>

      <div className="pt-12 border-t border-gray-200 dark:border-gray-800 mt-12">
        <h3 className="text-sm text-gray-500 dark:text-gray-400 mb-4 uppercase tracking-wider">Ambiyans Sesleri</h3>
        <div className="flex justify-center gap-4">
          {AMBIENT_SOUNDS.map(sound => (
              <button 
                key={sound.id}
                onClick={() => toggleSound(sound.id)}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${activeSoundId === sound.id ? 'bg-indigo-600 text-white scale-110' : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-300 dark:hover:bg-gray-700'}`}
                title={sound.name}
              >
                 <span className="text-xl">{sound.icon}</span>
              </button>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const DashboardView = ({ activeProfile, logs, isBirthday, showBirthdayBanner, dismissBirthday, setActiveView, setGlobalDateSelection }: any) => {
  if (!activeProfile) return null;

  const todayLogs = logs.filter((l: any) => l.profileId === activeProfile.id && l.date === getTodayDate());
  const totalCalories = todayLogs.reduce((acc: number, curr: any) => acc + (curr.caloriesBurned || 0), 0);
  const totalSleep = todayLogs.filter((l: any) => l.type === ActivityType.SLEEP).reduce((acc: number, curr: any) => acc + curr.duration, 0);
  const totalWork = todayLogs.filter((l: any) => l.type === ActivityType.STUDY).reduce((acc: number, curr: any) => acc + curr.duration, 0);

  return (
    <div className="space-y-6 animate-slide-up">
      {showBirthdayBanner && (
        <div className="bg-gradient-to-r from-pink-500 via-red-500 to-yellow-500 p-1 rounded-2xl shadow-2xl animate-blob">
          <div className="bg-white dark:bg-gray-900 rounded-xl p-6 text-center relative overflow-hidden">
            <div className="relative z-10">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">🎉 Mutlu Yıllar, {activeProfile.name}! 🎂</h2>
              <p className="text-gray-800 dark:text-white/90 mb-4">Senin için harika bir yıl olmasını dileriz.</p>
              <div className="flex justify-center gap-4">
                <button onClick={() => dismissBirthday(false)} className="text-sm text-gray-800 dark:text-white underline opacity-70 hover:opacity-100">Teşekkürler</button>
                <button onClick={() => dismissBirthday(true)} className="text-sm text-gray-800 dark:text-white bg-white/20 px-3 py-1 rounded hover:bg-white/30">Bu sene tekrar gösterme</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border-orange-500/30">
          <h3 className="text-orange-600 dark:text-orange-400 font-medium mb-2">Günlük Kalori</h3>
          <div className="text-4xl font-bold text-gray-900 dark:text-white">{totalCalories} <span className="text-lg font-normal text-gray-500 dark:text-gray-400">kcal</span></div>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border-blue-500/30">
          <h3 className="text-blue-600 dark:text-blue-400 font-medium mb-2">Uyku Süresi</h3>
          <div className="text-4xl font-bold text-gray-900 dark:text-white">{(totalSleep / 3600).toFixed(1)} <span className="text-lg font-normal text-gray-500 dark:text-gray-400">saat</span></div>
        </Card>
        <Card className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 border-purple-500/30">
           <h3 className="text-purple-600 dark:text-purple-400 font-medium mb-2">Çalışma</h3>
          <div className="text-4xl font-bold text-gray-900 dark:text-white">{Math.floor(totalWork / 60)} <span className="text-lg font-normal text-gray-500 dark:text-gray-400">dk</span></div>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
         <Card>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Son Aktiviteler</h3>
              <button onClick={() => setActiveView('calendar')} className="text-sm text-indigo-500 dark:text-indigo-400 hover:text-indigo-300">Takvime Git &rarr;</button>
            </div>
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
              {isBirthday && (
                  <div className="flex items-center justify-between bg-gradient-to-r from-pink-100 to-red-100 dark:from-pink-900/40 dark:to-red-900/40 p-3 rounded-lg border-l-2 border-red-500 animate-pulse">
                    <div>
                      <div className="font-bold text-red-600 dark:text-red-400">🎂 Doğum Günün Kutlu Olsun!</div>
                      <div className="text-xs text-red-500 dark:text-red-300">{getTodayDate()}</div>
                    </div>
                    <div className="text-xl">🎉</div>
                  </div>
              )}
              {logs.filter((l: any) => l.profileId === activeProfile.id).sort((a: any,b: any) => b.id.localeCompare(a.id)).slice(0, 5).map((log: any) => (
                <div key={log.id} className="flex items-center justify-between bg-gray-100 dark:bg-gray-700/30 p-3 rounded-lg border-l-2 border-gray-300 dark:border-gray-600">
                  <div>
                    <div className="font-medium text-gray-900 dark:text-white">{log.title}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{log.date} • {log.type}</div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-bold ${log.status === ActivityStatus.GOAL ? 'text-yellow-600 dark:text-yellow-400' : 'text-green-600 dark:text-green-400'}`}>
                      {log.status}
                    </div>
                    {log.type !== ActivityType.SLEEP && (
                       <div className="text-xs text-gray-500 dark:text-gray-400">{log.distance ? `${log.distance}km` : `${Math.floor(log.duration/60)}dk`}</div>
                    )}
                  </div>
                </div>
              ))}
              {logs.length === 0 && !isBirthday && <div className="text-center text-gray-500 py-4">Henüz aktivite yok.</div>}
            </div>
         </Card>
         <Card className="flex flex-col justify-center items-center text-center">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Hızlı Başlangıç</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">Bugün ne yapmak istersin?</p>
            <div className="grid grid-cols-2 gap-4 w-full">
               <button onClick={() => { setGlobalDateSelection(getTodayDate()); setActiveView('work'); }} className="p-4 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white transition-transform hover:scale-105 shadow-lg">
                  💼 Çalışma Başlat
               </button>
               <button onClick={() => { setGlobalDateSelection(getTodayDate()); setActiveView('sport'); }} className="p-4 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-white transition-transform hover:scale-105 shadow-lg">
                  💪 Spor Yap
               </button>
            </div>
         </Card>
      </div>
    </div>
  );
};

const WorkView = ({ 
  activeProfile, 
  timerTime,
  // Fix: Destructure setTimerTime from props
  setTimerTime,
  isTimerActive, 
  setIsTimerActive, 
  saveTimerSession, 
  timerSubject, 
  setTimerSubject, 
  setIsFocusMode, 
  activeSoundId, 
  toggleSound, 
  currentSubjects, 
  addLog, 
  checkTimeLimit, 
  globalDateSelection, 
  updateProfileStats,
  timerMode,
  setTimerMode,
  setInitialCountdown,
  resetTimer
}: any) => {
  const [mode, setMode] = useState<'timer' | 'manual'>('timer');
  const [manualHours, setManualHours] = useState(0);
  const [manualMinutes, setManualMinutes] = useState(30);
  const [isGoal, setIsGoal] = useState(false);
  const [isCreatingSubject, setIsCreatingSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [targetDate, setTargetDate] = useState(globalDateSelection);
  
  // Countdown local state
  const [cdHours, setCdHours] = useState(0);
  const [cdMinutes, setCdMinutes] = useState(25);

  useEffect(() => { setTargetDate(globalDateSelection) }, [globalDateSelection]);

  const handleSetCountdown = () => {
    const seconds = (cdHours * 3600) + (cdMinutes * 60);
    if (seconds === 0) {
      alert("Lütfen bir süre girin.");
      return;
    }
    setInitialCountdown(seconds);
    setTimerMode('countdown');
  };

  const handleManualSave = () => {
    if (!activeProfile) return;
    const isPast = targetDate < getTodayDate();
    const isFuture = targetDate > getTodayDate();
    const isToday = targetDate === getTodayDate();

    if (isGoal && isPast) {
      alert("Geçmiş tarihli hedef eklenemez.");
      return;
    }

    const finalDuration = (manualHours * 3600) + (manualMinutes * 60);
    if (finalDuration === 0) { alert("Süre giriniz."); return; }

    if (!checkTimeLimit(targetDate, finalDuration)) return;

    let finalSubject = timerSubject;
    if (isCreatingSubject) {
      if (!newSubjectName.trim()) { alert("Konu adı giriniz."); return; }
      finalSubject = newSubjectName;
      updateProfileStats({ customSubjects: [...currentSubjects, newSubjectName] });
      setTimerSubject(newSubjectName);
      setIsCreatingSubject(false);
      setNewSubjectName('');
    }

    let status = ActivityStatus.COMPLETED;
    if (isFuture) status = ActivityStatus.GOAL;
    else if (isToday && isGoal) status = ActivityStatus.GOAL;

    const newLog: ActivityLog = {
      id: generateId(),
      profileId: activeProfile.id,
      title: finalSubject,
      duration: finalDuration,
      date: targetDate,
      type: ActivityType.STUDY,
      status: status
    };
    addLog(newLog);
    alert("Çalışma kaydedildi!");
  };

  return (
     <div className="space-y-6">
        <div className="flex justify-center mb-6">
           <div className="bg-gray-200 dark:bg-gray-800 p-1 rounded-xl inline-flex">
              <button onClick={() => setMode('timer')} className={`px-6 py-2 rounded-lg transition-colors ${mode === 'timer' ? 'bg-indigo-600 text-white' : 'text-gray-500 dark:text-gray-400'}`}>Zamanlayıcı</button>
              <button onClick={() => setMode('manual')} className={`px-6 py-2 rounded-lg transition-colors ${mode === 'manual' ? 'bg-indigo-600 text-white' : 'text-gray-500 dark:text-gray-400'}`}>Manuel Giriş</button>
           </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {mode === 'timer' ? (
             <Card className="flex flex-col items-center justify-center min-h-[400px] relative overflow-hidden group">
                <div className={`absolute inset-0 bg-indigo-500/5 transition-opacity duration-1000 ${isTimerActive ? 'opacity-100 animate-pulse' : 'opacity-0'}`}></div>
                
                <button 
                  onClick={() => setIsFocusMode(true)}
                  className="absolute top-4 right-4 p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-indigo-100 dark:hover:bg-indigo-900 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all"
                  title="Odak Moduna Geç"
                >
                   <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
                </button>

                <div className="flex gap-2 mb-6 z-10">
                  <button 
                    onClick={() => { setTimerMode('stopwatch'); setIsTimerActive(false); setTimerTime(0); }}
                    className={`text-sm px-3 py-1 rounded-full ${timerMode === 'stopwatch' ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 font-bold' : 'text-gray-500'}`}
                  >
                    Serbest Çalışma
                  </button>
                  <button 
                    onClick={() => { if(timerMode !== 'countdown') handleSetCountdown(); }}
                    className={`text-sm px-3 py-1 rounded-full ${timerMode === 'countdown' ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 font-bold' : 'text-gray-500'}`}
                  >
                    Hedef Süre
                  </button>
                </div>

                {timerMode === 'countdown' && !isTimerActive && timerTime === 0 && (
                  <div className="flex items-end gap-2 mb-6 z-10 bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg">
                    <div>
                      <label className="text-xs text-gray-500">Saat</label>
                      <input type="number" min="0" value={cdHours} onChange={e => setCdHours(Number(e.target.value))} className="w-16 p-2 border rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white text-center"/>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">Dakika</label>
                      <input type="number" min="0" value={cdMinutes} onChange={e => setCdMinutes(Number(e.target.value))} className="w-16 p-2 border rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white text-center"/>
                    </div>
                    <button onClick={handleSetCountdown} className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-500">Ayarla</button>
                  </div>
                )}

                <div className={`text-7xl font-mono font-bold text-gray-800 dark:text-white mb-12 relative z-10 tabular-nums tracking-wider transition-all ${isTimerActive ? 'scale-110 text-indigo-600 dark:text-indigo-300' : ''}`}>
                {formatTime(timerTime)}
                </div>

                <div className="flex gap-4 relative z-10">
                <button 
                   onClick={resetTimer}
                   className="w-20 h-20 rounded-full bg-gray-300 dark:bg-gray-700 flex items-center justify-center text-gray-800 dark:text-white text-2xl transition-all transform hover:scale-105 shadow-xl"
                   title="Sıfırla"
                >
                   ↺
                </button>
                <button 
                   onClick={() => setIsTimerActive(!isTimerActive)}
                   disabled={timerMode === 'countdown' && timerTime === 0}
                   className={`w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl transition-all transform hover:scale-105 shadow-xl ${isTimerActive ? 'bg-red-500' : 'bg-indigo-500'} disabled:opacity-50`}
                >
                   {isTimerActive ? '⏸' : '▶'}
                </button>
                <button 
                   onClick={saveTimerSession}
                   className="w-20 h-20 rounded-full bg-green-600 flex items-center justify-center text-white text-2xl transition-all transform hover:scale-105 shadow-xl disabled:opacity-50 disabled:scale-100"
                >
                   💾
                </button>
                </div>
                {isTimerActive && <div className="mt-8 text-gray-500 dark:text-gray-400 animate-bounce">Odaklanılıyor...</div>}
             </Card>
          ) : (
             <Card className="flex flex-col justify-center min-h-[400px]">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 text-center">Geçmiş/Bugün Girişi</h2>
                <div className="grid grid-cols-2 gap-4 mb-6">
                   <div>
                      <label className="block text-gray-600 dark:text-gray-400 text-sm mb-2">Saat</label>
                      <input type="number" min="0" value={manualHours} onChange={e => setManualHours(validateNonNegative(Number(e.target.value)))} className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-2xl text-center text-gray-900 dark:text-white" />
                   </div>
                   <div>
                      <label className="block text-gray-600 dark:text-gray-400 text-sm mb-2">Dakika</label>
                      <input type="number" min="0" max="59" value={manualMinutes} onChange={e => setManualMinutes(validateNonNegative(Number(e.target.value)))} className="w-full p-4 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 text-2xl text-center text-gray-900 dark:text-white" />
                   </div>
                </div>
                
                <div className="flex items-center gap-2 mb-4">
                   <input 
                    type="checkbox" 
                    id="work-goal" 
                    checked={isGoal} 
                    onChange={e => setIsGoal(e.target.checked)} 
                    disabled={targetDate < getTodayDate()}
                    className="w-5 h-5 rounded text-indigo-600 disabled:opacity-50" 
                   />
                   <label htmlFor="work-goal" className={`text-gray-700 dark:text-gray-300 ${targetDate < getTodayDate() ? 'opacity-50' : ''}`}>Bunu hedef olarak ekle</label>
                </div>
                
                <button onClick={handleManualSave} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-4 rounded-xl font-bold shadow-lg">
                   Manuel Kaydet
                </button>
             </Card>
          )}

          <div className="space-y-6">
             <Card>
               <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Odak Sesleri</h3>
               <div className="flex flex-wrap gap-3">
                  {AMBIENT_SOUNDS.map(sound => (
                     <button 
                       key={sound.id}
                       onClick={() => toggleSound(sound.id)}
                       className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-all ${activeSoundId === sound.id ? 'bg-indigo-600 text-white scale-105' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                     >
                        <span>{sound.icon}</span>
                        <span className="text-sm">{sound.name}</span>
                        {activeSoundId === sound.id && <span className="animate-pulse">🔊</span>}
                     </button>
                  ))}
               </div>
             </Card>

             <Card>
             <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Detaylar</h3>
             <div className="space-y-4">
                <div>
                   <label className="text-sm text-gray-600 dark:text-gray-400 block mb-2">Çalışma Konusu</label>
                   <div className="flex gap-2">
                     {!isCreatingSubject ? (
                        <select 
                        value={timerSubject} 
                        onChange={e => setTimerSubject(e.target.value)}
                        disabled={isTimerActive} 
                        className={`w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-3 text-gray-900 dark:text-white ${isTimerActive ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                           {currentSubjects.map((s: string) => <option key={s} value={s}>{s}</option>)}
                        </select>
                     ) : (
                        <input 
                           type="text"
                           placeholder="Yeni Konu Adı"
                           value={newSubjectName}
                           onChange={e => setNewSubjectName(e.target.value)}
                           className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-3 text-gray-900 dark:text-white"
                        />
                     )}
                     <button 
                        onClick={() => setIsCreatingSubject(!isCreatingSubject)}
                        disabled={isTimerActive}
                        className={`px-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 ${isTimerActive ? 'opacity-50 cursor-not-allowed' : ''}`}
                     >
                        {isCreatingSubject ? 'İptal' : '+'}
                     </button>
                   </div>
                   {isTimerActive && <p className="text-xs text-red-500 mt-1">Sayaç çalışırken konu değiştirilemez.</p>}
                   <p className="text-xs text-gray-500 mt-1">Yönetim sekmesinden de düzenleyebilirsiniz.</p>
                </div>
                <div>
                   <label className="text-sm text-gray-600 dark:text-gray-400 block mb-2">Tarih</label>
                   <input 
                   type="date" 
                   value={targetDate}
                   onChange={e => setTargetDate(e.target.value)}
                   className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-3 text-gray-900 dark:text-white"
                   />
                   {targetDate > getTodayDate() && <p className="text-xs text-yellow-600 dark:text-yellow-500 mt-1">⚠ İleri tarihli kayıtlar otomatik olarak "Hedef" eklenir.</p>}
                   {targetDate < getTodayDate() && <p className="text-xs text-blue-600 dark:text-blue-500 mt-1">ℹ Geçmiş tarihli kayıtlar hedef olamaz.</p>}
                </div>
             </div>
             </Card>
          </div>
        </div>
     </div>
  );
};

const SportView = ({ activeProfile, currentSports, globalDateSelection, addLog, checkTimeLimit, updateProfileStats }: any) => {
  const [subTab, setSubTab] = useState<'log' | 'ai'>('log');
  const [sportType, setSportType] = useState(currentSports[0] || 'Koşu');
  const [isCreatingSport, setIsCreatingSport] = useState(false);
  const [newSportName, setNewSportName] = useState('');
  const [duration, setDuration] = useState(30); 
  const [distance, setDistance] = useState(0);
  const [logDate, setLogDate] = useState(globalDateSelection);
  const [isGoal, setIsGoal] = useState(false);
  const [aiBodyPart, setAiBodyPart] = useState(BODY_PARTS[0]);
  const [aiExercises, setAiExercises] = useState<ExerciseRecommendation[]>([]);
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => { setLogDate(globalDateSelection) }, [globalDateSelection]);

  const handleSaveLog = () => {
    if (!activeProfile) return;
    const isPast = logDate < getTodayDate();
    const isFuture = logDate > getTodayDate();
    const isToday = logDate === getTodayDate();

    if (isGoal && isPast) {
      alert("Geçmiş tarihli hedef eklenemez.");
      return;
    }

    if (!checkTimeLimit(logDate, duration * 60)) return;

    const cals = calculateCalories(sportType, duration, activeProfile.weight, distance);
    
    let finalSport = sportType;
    if (isCreatingSport) {
       if (!newSportName.trim()) { alert("Spor adı giriniz."); return; }
       finalSport = newSportName;
       updateProfileStats({ customSports: [...currentSports, newSportName] });
       setSportType(newSportName);
       setIsCreatingSport(false);
       setNewSportName('');
    }

    let status = ActivityStatus.COMPLETED;
    if (isFuture) status = ActivityStatus.GOAL;
    else if (isToday && isGoal) status = ActivityStatus.GOAL;

    const newLog: ActivityLog = {
      id: generateId(),
      profileId: activeProfile.id,
      title: finalSport,
      duration: duration * 60,
      date: logDate,
      type: ActivityType.SPORT,
      status: status,
      distance: distance > 0 ? distance : undefined,
      caloriesBurned: cals
    };
    addLog(newLog);
    alert(`${status === ActivityStatus.GOAL ? 'Hedef' : 'Aktivite'} kaydedildi!`);
  };

  const handleAI = async () => {
    setLoadingAI(true);
    setAiExercises([]);
    try {
      const res = await getExerciseRecommendations(aiBodyPart);
      setAiExercises(res);
    } catch (e) {
      alert("AI servisine erişilemedi.");
    } finally {
      setLoadingAI(false);
    }
  };

  return (
    <div className="animate-slide-up space-y-6">
      <div className="flex p-1 bg-gray-200 dark:bg-gray-800/50 rounded-xl max-w-xl mx-auto mb-6">
         <button onClick={() => setSubTab('log')} className={`flex-1 py-2 rounded-lg text-sm ${subTab === 'log' ? 'bg-emerald-600 text-white' : 'text-gray-500 dark:text-gray-400'}`}>Aktivite Ekle</button>
         <button onClick={() => setSubTab('ai')} className={`flex-1 py-2 rounded-lg text-sm ${subTab === 'ai' ? 'bg-emerald-600 text-white' : 'text-gray-500 dark:text-gray-400'}`}>Yapay Zeka Antrenörü</button>
      </div>

      {subTab === 'log' && (
        <Card className="max-w-2xl mx-auto">
           <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Spor Aktivitesi Kaydet</h2>
           <div className="grid md:grid-cols-2 gap-4 mb-4">
              <div>
                 <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Spor Türü</label>
                 <div className="flex gap-2">
                   {!isCreatingSport ? (
                      <select value={sportType} onChange={e => setSportType(e.target.value)} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white">
                         {currentSports.map((s: string) => <option key={s} value={s}>{s}</option>)}
                      </select>
                   ) : (
                      <input 
                         type="text"
                         placeholder="Yeni Spor Adı"
                         value={newSportName}
                         onChange={e => setNewSportName(e.target.value)}
                         className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white"
                      />
                   )}
                   <button 
                      onClick={() => setIsCreatingSport(!isCreatingSport)}
                      className="px-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600"
                   >
                      {isCreatingSport ? 'İptal' : '+'}
                   </button>
                 </div>
              </div>
              <div>
                 <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Tarih</label>
                 <input type="date" value={logDate} onChange={e => setLogDate(e.target.value)} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white" />
              </div>
           </div>
           <div className="grid md:grid-cols-2 gap-4 mb-6">
              <div>
                 <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Süre (Dakika)</label>
                 <input type="number" min="0" value={duration} onChange={e => setDuration(validateNonNegative(Number(e.target.value)))} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white" />
              </div>
              <div>
                 <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Mesafe (km) - Opsiyonel</label>
                 <input type="number" min="0" step="0.1" value={distance} onChange={e => setDistance(validateNonNegative(Number(e.target.value)))} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white" placeholder="Örn: 5.2" />
              </div>
           </div>
           <div className="mb-4">
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  id="sport-goal" 
                  checked={isGoal} 
                  onChange={e => setIsGoal(e.target.checked)} 
                  disabled={logDate < getTodayDate()}
                  className="w-5 h-5 rounded text-emerald-600 disabled:opacity-50" 
                />
                <label htmlFor="sport-goal" className={`text-gray-700 dark:text-gray-300 ${logDate < getTodayDate() ? 'opacity-50' : ''}`}>Bunu hedef olarak ekle</label>
              </div>
           </div>
           {logDate > getTodayDate() && (
              <div className="bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-600/30 p-3 rounded-lg mb-4 text-yellow-800 dark:text-yellow-200 text-sm text-center">
                 ⚠ İleri tarihli kayıtlar otomatik olarak "Hedef" eklenir.
              </div>
           )}
           <button onClick={handleSaveLog} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-4 rounded-xl font-bold shadow-lg transition-transform active:scale-95">
              {(logDate > getTodayDate() || isGoal) ? 'Hedef Olarak Ekle' : 'Aktiviteyi Kaydet'}
           </button>
        </Card>
      )}

      {subTab === 'ai' && (
        <div className="grid md:grid-cols-3 gap-6">
           <Card className="h-fit">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Program Oluşturucu</h3>
              <label className="block text-sm text-gray-600 dark:text-gray-400 mb-2">Bölge Seçin</label>
              <select value={aiBodyPart} onChange={e => setAiBodyPart(e.target.value)} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white mb-4">
                 {BODY_PARTS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
              <button onClick={handleAI} disabled={loadingAI} className="w-full bg-purple-600 hover:bg-purple-500 text-white py-3 rounded-lg font-bold transition-colors disabled:opacity-50">
                 {loadingAI ? 'Düşünülüyor...' : 'Program Hazırla'}
              </button>
           </Card>
           <div className="md:col-span-2 space-y-4">
              {aiExercises.length > 0 ? (
                aiExercises.map((ex, idx) => (
                  <div key={idx} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4 rounded-xl hover:border-emerald-500 transition-colors animate-slide-up" style={{animationDelay: `${idx * 100}ms`}}>
                     <div className="flex justify-between items-start mb-2">
                        <h4 className="text-emerald-600 dark:text-emerald-400 font-bold text-lg">{ex.name}</h4>
                        <span className="bg-gray-100 dark:bg-gray-900 px-2 py-1 rounded text-xs text-gray-600 dark:text-gray-300 font-mono">{ex.reps}</span>
                     </div>
                     <p className="text-gray-600 dark:text-gray-400 text-sm">{ex.description}</p>
                  </div>
                ))
              ) : (
                 <div className="flex items-center justify-center h-64 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl text-gray-500">
                    AI tavsiyesi için bölge seçin.
                 </div>
              )}
           </div>
        </div>
      )}
    </div>
  );
};

const BodyView = ({ activeProfile, updateProfileStats }: any) => {
   const [statWeight, setStatWeight] = useState(activeProfile?.weight || 70);
   const [statHeight, setStatHeight] = useState(activeProfile?.height || 170);
   const [statNeck, setStatNeck] = useState(activeProfile?.neck || 35);
   const [statWaist, setStatWaist] = useState(activeProfile?.waist || 80);
   const [statHip, setStatHip] = useState(activeProfile?.hip || 90);
   const [bfResult, setBfResult] = useState<number | null>(null);

   useEffect(() => {
      if(activeProfile) {
         setStatWeight(activeProfile.weight);
         setStatHeight(activeProfile.height);
         setStatNeck(activeProfile.neck || 35);
         setStatWaist(activeProfile.waist || 80);
         setStatHip(activeProfile.hip || 90);
      }
   }, [activeProfile]);

   const calculateBF = () => {
     let bf = 0;
     const h = statHeight;
     const n = statNeck;
     const w = statWaist;
     
     if (activeProfile?.gender === 'male') {
       bf = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
     } else {
       const hip = statHip;
       bf = 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.22100 * Math.log10(h)) - 450;
     }
     setBfResult(Number(bf.toFixed(1)));
   };

   const saveBodyStats = () => {
      updateProfileStats({
         weight: statWeight,
         height: statHeight,
         neck: statNeck,
         waist: statWaist,
         hip: statHip
      });
      alert("Vücut ölçüleri profile kaydedildi.");
   };

   return (
      <div className="animate-slide-up">
         <Card className="max-w-xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Vücut Analizi & Takibi</h2>
            <div className="space-y-4">
               <div className="grid grid-cols-2 gap-4">
                  <div>
                     <label className="text-gray-600 dark:text-gray-400 text-sm">Kilo (kg) [Max: 200]</label>
                     <input type="number" min="0" max="200" step="0.1" value={statWeight} onChange={e => setStatWeight(validateWithMax(Number(e.target.value), 200))} className="w-full p-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
                  </div>
                  <div>
                     <label className="text-gray-600 dark:text-gray-400 text-sm">Boy (cm) [Max: 230]</label>
                     <input type="number" min="0" max="230" step="0.1" value={statHeight} onChange={e => setStatHeight(validateWithMax(Number(e.target.value), 230))} className="w-full p-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
                  </div>
               </div>
               <div className="grid grid-cols-2 gap-4">
                  <div>
                     <label className="text-gray-600 dark:text-gray-400 text-sm">Boyun (cm) [Max: 80]</label>
                     <input type="number" min="0" max="80" step="0.1" value={statNeck} onChange={e => setStatNeck(validateWithMax(Number(e.target.value), 80))} className="w-full p-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
                  </div>
                  <div>
                     <label className="text-gray-600 dark:text-gray-400 text-sm">Bel (cm) [Max: 150]</label>
                     <input type="number" min="0" max="150" step="0.1" value={statWaist} onChange={e => setStatWaist(validateWithMax(Number(e.target.value), 150))} className="w-full p-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
                  </div>
               </div>
               {activeProfile?.gender === 'female' && (
                  <div>
                     <label className="text-gray-600 dark:text-gray-400 text-sm">Kalça (cm) [Max: 150]</label>
                     <input type="number" min="0" max="150" step="0.1" value={statHip} onChange={e => setStatHip(validateWithMax(Number(e.target.value), 150))} className="w-full p-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
                  </div>
               )}
               <div className="flex gap-4">
                  <button onClick={calculateBF} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-lg mt-4">Yağ Oranı Hesapla</button>
                  <button onClick={saveBodyStats} className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-lg mt-4">Profile Kaydet</button>
               </div>
            </div>
            {bfResult && (
               <div className="mt-6 p-4 bg-gray-100 dark:bg-gray-900/50 rounded-xl text-center animate-blob">
                  <div className="text-sm text-gray-600 dark:text-gray-400">Tahmini Yağ Oranı</div>
                  <div className="text-4xl font-bold text-gray-900 dark:text-white">%{bfResult}</div>
               </div>
            )}
         </Card>
      </div>
   );
};

const SleepView = ({ activeProfile, activeProfileId, logs, globalDateSelection, checkTimeLimit, addLog, setPendingSleepLog, setShowSleepConflictModal }: any) => {
   const [date, setDate] = useState(globalDateSelection);
   const [hours, setHours] = useState(7);
   const [minutes, setMinutes] = useState(0);

   useEffect(() => { setDate(globalDateSelection) }, [globalDateSelection]);

   const handleSave = () => {
      if (!activeProfile) return;
      if (date > getTodayDate()) {
         alert("Gelecek tarih için uyku girilemez!");
         return;
      }
      
      const totalSeconds = (hours * 3600) + (minutes * 60);

      const existingSleep = logs.find((l: any) => l.profileId === activeProfileId && l.date === date && l.type === ActivityType.SLEEP);
      if (!existingSleep) {
         if (!checkTimeLimit(date, totalSeconds)) return;
      }

      const newSleepLog: ActivityLog = {
         id: generateId(),
         profileId: activeProfile.id,
         title: 'Uyku',
         duration: totalSeconds,
         date,
         type: ActivityType.SLEEP,
         status: ActivityStatus.COMPLETED
      };
      
      if (existingSleep) {
        setPendingSleepLog(newSleepLog);
        setShowSleepConflictModal(true);
      } else {
        addLog(newSleepLog);
        alert("Uyku kaydedildi 💤");
      }
   };

   return (
      <div className="max-w-md mx-auto animate-slide-up">
         <Card className="text-center">
            <div className="text-6xl mb-4">🌙</div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Uyku Takibi</h2>
            
            <div className="space-y-4 text-left">
               <div>
                  <label className="text-gray-600 dark:text-gray-400 text-sm block mb-1">Tarih</label>
                  <input type="date" max={getTodayDate()} value={date} onChange={e => setDate(e.target.value)} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white" />
               </div>
               <div className="grid grid-cols-2 gap-4">
                 <div>
                    <label className="text-gray-600 dark:text-gray-400 text-sm block mb-1">Saat</label>
                    <input type="number" min="0" max="24" value={hours} onChange={e => setHours(validateNonNegative(Number(e.target.value)))} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white" />
                 </div>
                 <div>
                    <label className="text-gray-600 dark:text-gray-400 text-sm block mb-1">Dakika</label>
                    <input type="number" min="0" max="59" value={minutes} onChange={e => setMinutes(validateNonNegative(Number(e.target.value)))} className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-900 dark:text-white" />
                 </div>
               </div>
               <button onClick={handleSave} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-lg font-bold">Kaydet</button>
            </div>
         </Card>
      </div>
   );
};

const AnalyticsView = ({ activeProfileId, logs, getAggregatedLogs }: any) => {
  const [timeRange, setTimeRange] = useState<'day' | 'week' | 'month' | 'year'>('week');
  const [cursorDate, setCursorDate] = useState(new Date());

  const getRangeDates = () => {
    const start = new Date(cursorDate);
    const end = new Date(cursorDate);
    
    if (timeRange === 'day') {
    } else if (timeRange === 'week') {
      const day = start.getDay();
      const diff = start.getDate() - day + (day === 0 ? -6 : 1); 
      start.setDate(diff);
      end.setDate(start.getDate() + 6);
    } else if (timeRange === 'month') {
      start.setDate(1);
      end.setMonth(start.getMonth() + 1);
      end.setDate(0);
    } else if (timeRange === 'year') {
      start.setMonth(0, 1);
      end.setMonth(11, 31);
    }
    start.setHours(0,0,0,0);
    end.setHours(23,59,59,999);
    return { start, end };
  };

  const { start, end } = getRangeDates();

  const shiftDate = (direction: number) => {
    const newDate = new Date(cursorDate);
    if (direction > 0) {
       const today = new Date();
       today.setHours(0,0,0,0);
       if (timeRange === 'day' && newDate >= today) return;
       if (newDate > today) return;
    }

    if (timeRange === 'day') newDate.setDate(newDate.getDate() + direction);
    if (timeRange === 'week') newDate.setDate(newDate.getDate() + (direction * 7));
    if (timeRange === 'month') newDate.setMonth(newDate.getMonth() + direction);
    if (timeRange === 'year') newDate.setFullYear(newDate.getFullYear() + direction);
    
    if (direction > 0 && newDate > new Date()) return;
    
    setCursorDate(newDate);
  };

  const rangeLogs = logs.filter((l: any) => {
    if (l.profileId !== activeProfileId) return false;
    const d = new Date(l.date);
    return d >= start && d <= end;
  });

  const aggregatedRangeLogs = getAggregatedLogs(rangeLogs);

  const totalWorkMin = rangeLogs.filter((l: any) => l.type === ActivityType.STUDY).reduce((acc: number, c: any) => acc + c.duration, 0) / 60;
  const totalSportMin = rangeLogs.filter((l: any) => l.type === ActivityType.SPORT).reduce((acc: number, c: any) => acc + c.duration, 0) / 60;
  const totalCalories = rangeLogs.reduce((acc: number, c: any) => acc + (c.caloriesBurned || 0), 0);
  const sleepLogs = rangeLogs.filter((l: any) => l.type === ActivityType.SLEEP);
  const avgSleep = sleepLogs.length > 0 ? (sleepLogs.reduce((acc: number, c: any) => acc + c.duration, 0) / 3600) / sleepLogs.length : 0;

  return (
    <div className="animate-slide-up space-y-6">
       <div className="flex flex-col md:flex-row justify-between items-center bg-white dark:bg-gray-800/50 p-4 rounded-xl border border-gray-200 dark:border-transparent">
          <div className="flex bg-gray-100 dark:bg-gray-900 rounded-lg p-1 mb-4 md:mb-0">
             {['day', 'week', 'month', 'year'].map((r: any) => (
                <button 
                  key={r} 
                  onClick={() => { setTimeRange(r); setCursorDate(new Date()); }}
                  className={`px-4 py-2 rounded-md text-sm capitalize ${timeRange === r ? 'bg-indigo-600 text-white' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                  {{'day':'Günlük','week':'Haftalık','month':'Aylık','year':'Yıllık'}[r as string]}
                </button>
             ))}
          </div>
          <div className="flex items-center gap-4">
             <button onClick={() => shiftDate(-1)} className="p-2 bg-gray-200 dark:bg-gray-700 rounded-full hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white">&lt;</button>
             <span className="font-bold text-gray-900 dark:text-white min-w-[150px] text-center">
                {timeRange === 'day' && start.toLocaleDateString('tr-TR')}
                {timeRange === 'week' && `${start.toLocaleDateString('tr-TR', {day:'numeric', month:'short'})} - ${end.toLocaleDateString('tr-TR', {day:'numeric', month:'short'})}`}
                {timeRange === 'month' && start.toLocaleDateString('tr-TR', {month:'long', year:'numeric'})}
                {timeRange === 'year' && start.getFullYear()}
             </span>
             <button onClick={() => shiftDate(1)} className="p-2 bg-gray-200 dark:bg-gray-700 rounded-full hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white disabled:opacity-30" disabled={end >= new Date(new Date().setHours(0,0,0,0))}>&gt;</button>
          </div>
       </div>

       <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-500/30 p-4">
             <div className="text-indigo-600 dark:text-indigo-400 text-sm mb-1">Toplam Çalışma</div>
             <div className="text-2xl font-bold text-gray-900 dark:text-white">{Math.round(totalWorkMin)} <span className="text-sm font-normal">dk</span></div>
          </Card>
          <Card className="bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-500/30 p-4">
             <div className="text-emerald-600 dark:text-emerald-400 text-sm mb-1">Toplam Spor</div>
             <div className="text-2xl font-bold text-gray-900 dark:text-white">{Math.round(totalSportMin)} <span className="text-sm font-normal">dk</span></div>
          </Card>
          <Card className="bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-500/30 p-4">
             <div className="text-orange-600 dark:text-orange-400 text-sm mb-1">Yakılan Kalori</div>
             <div className="text-2xl font-bold text-gray-900 dark:text-white">{totalCalories} <span className="text-sm font-normal">kcal</span></div>
          </Card>
          <Card className="bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-500/30 p-4">
             <div className="text-purple-600 dark:text-purple-400 text-sm mb-1">Ortalama Uyku</div>
             <div className="text-2xl font-bold text-gray-900 dark:text-white">{avgSleep.toFixed(1)} <span className="text-sm font-normal">saat</span></div>
          </Card>
       </div>

       <Card>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Aktivite Özeti ({aggregatedRangeLogs.length})</h3>
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
             {aggregatedRangeLogs.sort((a: any,b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((log: any) => (
                <div key={log.id} className="flex justify-between items-center bg-gray-100 dark:bg-gray-900/50 p-3 rounded border border-gray-200 dark:border-gray-700 group">
                   <div>
                      <div className="font-bold text-gray-800 dark:text-gray-200">{log.title}</div>
                      <div className="text-xs text-gray-500">{log.date} • {log.type}</div>
                   </div>
                   <div className="flex items-center gap-3">
                     <div className="text-right text-sm text-gray-800 dark:text-gray-300">
                        {log.type === ActivityType.SLEEP 
                           ? `${(log.duration/3600).toFixed(1)} sa` 
                           : `${Math.floor(log.duration/60)} dk`}
                     </div>
                   </div>
                </div>
             ))}
             {aggregatedRangeLogs.length === 0 && <div className="text-center text-gray-500">Bu tarih aralığında kayıt bulunamadı.</div>}
          </div>
       </Card>
    </div>
  );
};

const CalendarView = ({ logs, activeProfileId, activeProfile, setGlobalDateSelection, setShowCalendarActionModal, getAggregatedLogs }: any) => {
   const [viewDate, setViewDate] = useState(new Date());
   const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
   const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay();
   const startOffset = firstDay === 0 ? 6 : firstDay - 1; 
   const today = new Date();

   const monthLogs = logs.filter((l: any) => {
      const d = new Date(l.date);
      return d.getMonth() === viewDate.getMonth() && d.getFullYear() === viewDate.getFullYear() && l.profileId === activeProfileId;
   });

   const onDayClick = (day: number) => {
      const dateStr = `${viewDate.getFullYear()}-${String(viewDate.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      setGlobalDateSelection(dateStr);
      setShowCalendarActionModal(true);
   };

   const getDayContent = (day: number) => {
      const dateStr = `${viewDate.getFullYear()}-${String(viewDate.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const dayLogs = monthLogs.filter((l: any) => l.date === dateStr);
      return { dayLogs, dateStr };
   };

   return (
      <div className="animate-slide-up">
         <Card>
            <div className="flex justify-between items-center mb-6">
               <button onClick={() => setViewDate(new Date(viewDate.setMonth(viewDate.getMonth()-1)))} className="text-gray-400 hover:text-gray-900 dark:hover:text-white">&larr; Önceki</button>
               <h2 className="text-xl font-bold text-gray-900 dark:text-white">{viewDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}</h2>
               <button onClick={() => setViewDate(new Date(viewDate.setMonth(viewDate.getMonth()+1)))} className="text-gray-400 hover:text-gray-900 dark:hover:text-white">Sonraki &rarr;</button>
            </div>
            
            <div className="grid grid-cols-7 gap-2 mb-2 text-center text-gray-500 text-sm">
               {['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(d => <div key={d}>{d}</div>)}
            </div>

            <div className="grid grid-cols-7 gap-2">
               {[...Array(startOffset)].map((_, i) => <div key={`empty-${i}`} className="h-24 bg-transparent"></div>)}
               {[...Array(daysInMonth)].map((_, i) => {
                  const day = i + 1;
                  const { dayLogs } = getDayContent(day);
                  const aggregatedDayLogs = getAggregatedLogs(dayLogs);
                  const visibleLogs = aggregatedDayLogs.filter((l: any) => l.type !== ActivityType.SLEEP);

                  const isToday = day === today.getDate() && viewDate.getMonth() === today.getMonth() && viewDate.getFullYear() === today.getFullYear();
                  
                  let isBirthday = false;
                  if (activeProfile) {
                     const dob = new Date(activeProfile.birthDate);
                     isBirthday = day === dob.getDate() && viewDate.getMonth() === dob.getMonth();
                  }

                  return (
                     <button 
                        key={day} 
                        onClick={() => onDayClick(day)}
                        className={`h-24 rounded-lg border p-1 relative overflow-hidden group hover:border-indigo-500 transition-colors bg-white/50 dark:bg-gray-800/50 text-left 
                         ${isToday ? 'border-indigo-400 shadow-indigo-500/20 shadow-lg' : 'border-gray-200 dark:border-gray-700'}`}
                      >
                        <div className="flex justify-between items-start">
                            <span className={`text-sm block mb-1 pl-1 ${isToday ? 'text-indigo-600 dark:text-indigo-300 font-bold' : 'text-gray-500 dark:text-gray-400'}`}>{day}</span>
                            {isBirthday && <span className="text-lg">🎂</span>}
                        </div>
                        
                        <div className="flex flex-col gap-1">
                           {visibleLogs.slice(0, 2).map((l: any, idx: number) => (
                              <div key={idx} className={`text-[10px] truncate px-1 rounded ${l.status === ActivityStatus.GOAL ? 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200' : 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200'}`}>
                                 {l.title}
                              </div>
                           ))}
                           {visibleLogs.length > 2 && <div className="text-[10px] text-gray-500 text-center">+{visibleLogs.length - 2}</div>}
                        </div>
                     </button>
                  );
               })}
            </div>
         </Card>
      </div>
   );
};

const ManageView = ({ activeProfile, updateProfileStats, currentSubjects, currentSports }: any) => {
   const [newSubj, setNewSubj] = useState('');
   const [newSport, setNewSport] = useState('');

   if (!activeProfile) return null;

   const addSubject = () => {
      if(!newSubj) return;
      updateProfileStats({ customSubjects: [...currentSubjects, newSubj] });
      setNewSubj('');
   };

   const addSport = () => {
      if(!newSport) return;
      updateProfileStats({ customSports: [...currentSports, newSport] });
      setNewSport('');
   };

   const removeSubject = (s: string) => {
      updateProfileStats({ customSubjects: currentSubjects.filter((i: string) => i !== s) });
   };

   const removeSport = (s: string) => {
      updateProfileStats({ customSports: currentSports.filter((i: string) => i !== s) });
   };

   return (
      <div className="grid md:grid-cols-2 gap-6 animate-slide-up">
         <Card>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Çalışma Konuları</h3>
            <div className="flex gap-2 mb-4">
               <input value={newSubj} onChange={e => setNewSubj(e.target.value)} placeholder="Yeni konu..." className="flex-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded p-2 text-gray-900 dark:text-white text-sm"/>
               <button onClick={addSubject} className="bg-indigo-600 px-4 rounded text-white">+</button>
            </div>
            <div className="flex flex-wrap gap-2">
               {currentSubjects.map((s: string) => (
                  <span key={s} className="bg-gray-200 dark:bg-gray-700 px-3 py-1 rounded-full text-sm text-gray-800 dark:text-gray-300 flex items-center gap-2">
                     {s}
                     <button onClick={() => removeSubject(s)} className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300">×</button>
                  </span>
               ))}
            </div>
         </Card>
         <Card>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Spor Türleri</h3>
            <div className="flex gap-2 mb-4">
               <input value={newSport} onChange={e => setNewSport(e.target.value)} placeholder="Yeni spor..." className="flex-1 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded p-2 text-gray-900 dark:text-white text-sm"/>
               <button onClick={addSport} className="bg-emerald-600 px-4 rounded text-white">+</button>
            </div>
            <div className="flex flex-wrap gap-2">
               {currentSports.map((s: string) => (
                  <span key={s} className="bg-gray-200 dark:bg-gray-700 px-3 py-1 rounded-full text-sm text-gray-800 dark:text-gray-300 flex items-center gap-2">
                     {s}
                     <button onClick={() => removeSport(s)} className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300">×</button>
                  </span>
               ))}
            </div>
         </Card>
      </div>
   );
};

// --- Main App ---

export default function App() {
  // Theme State
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // State
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  
  // Navigation & UI State
  const [activeView, setActiveView] = useState<'dashboard' | 'work' | 'sport' | 'body' | 'sleep' | 'calendar' | 'analytics' | 'manage'>('dashboard');
  const [globalDateSelection, setGlobalDateSelection] = useState<string>(getTodayDate());

  // Global Timer State (LIFTED)
  const [timerTime, setTimerTime] = useState(0);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [timerSubject, setTimerSubject] = useState<string>('');
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [timerMode, setTimerMode] = useState<'stopwatch' | 'countdown'>('stopwatch');
  const [initialCountdown, setInitialCountdown] = useState(0);

  // Modals
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [birthdayDismissed, setBirthdayDismissed] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCalendarActionModal, setShowCalendarActionModal] = useState(false);
  
  // Log Editing
  const [logToEdit, setLogToEdit] = useState<ActivityLog | null>(null);
  const [showSleepConflictModal, setShowSleepConflictModal] = useState(false);
  const [pendingSleepLog, setPendingSleepLog] = useState<ActivityLog | null>(null);

  // Audio State
  const [activeSoundId, setActiveSoundId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerIntervalRef = useRef<any>(null);

  // -- Persist/Init --
  useEffect(() => {
    const savedProfiles = localStorage.getItem('cg_profiles');
    if (savedProfiles) {
      const parsed = JSON.parse(savedProfiles);
      setProfiles(parsed);
      if (parsed.length > 0 && !activeProfileId) setActiveProfileId(parsed[0].id);
      else if (parsed.length === 0) setShowProfileModal(true);
    } else {
      setShowProfileModal(true);
    }

    const savedLogs = localStorage.getItem('cg_logs');
    if (savedLogs) setLogs(JSON.parse(savedLogs));

    const savedTheme = localStorage.getItem('cg_theme') as 'dark'|'light';
    if (savedTheme) setTheme(savedTheme);
  }, []);

  useEffect(() => {
    localStorage.setItem('cg_profiles', JSON.stringify(profiles));
    localStorage.setItem('cg_logs', JSON.stringify(logs));
    localStorage.setItem('cg_theme', theme);
    
    // Update html class for theme
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [profiles, logs, theme]);

  // Timer Logic (Global)
  useEffect(() => {
    if (isTimerActive) {
      timerIntervalRef.current = setInterval(() => {
        setTimerTime(prev => {
          if (timerMode === 'countdown') {
             if (prev <= 0) {
                setIsTimerActive(false);
                return 0;
             }
             return prev - 1;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      clearInterval(timerIntervalRef.current);
    }
    return () => clearInterval(timerIntervalRef.current);
  }, [isTimerActive, timerMode]);

  // Audio Effect
  useEffect(() => {
    if (activeSoundId) {
      const sound = AMBIENT_SOUNDS.find(s => s.id === activeSoundId);
      if (sound && audioRef.current) {
        audioRef.current.src = sound.url;
        audioRef.current.play().catch(e => console.log("Audio play error:", e));
      }
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
  }, [activeSoundId]);

  const activeProfile = profiles.find(p => p.id === activeProfileId);
  
  // Derived Lists based on Active Profile
  const currentSubjects = useMemo(() => activeProfile?.customSubjects || ['Proje', 'Okuma', 'Yazılım'], [activeProfile]);
  const currentSports = useMemo(() => activeProfile?.customSports || ['Koşu', 'Yürüyüş', 'Yüzme', 'Bisiklet'], [activeProfile]);

  // Initialize timer subject
  useEffect(() => {
    if (!timerSubject && currentSubjects.length > 0) {
      setTimerSubject(currentSubjects[0]);
    }
  }, [currentSubjects, timerSubject]);

  // --- Utility Helpers ---

  const toggleSound = (id: string) => {
    if (activeSoundId === id) setActiveSoundId(null);
    else setActiveSoundId(id);
  };

  const checkTimeLimit = (date: string, additionalDuration: number, excludeLogId?: string) => {
    if (!activeProfileId) return false;
    const existingTotal = logs
      .filter(l => l.profileId === activeProfileId && l.date === date && l.id !== excludeLogId)
      .reduce((acc, curr) => acc + curr.duration, 0);

    if ((existingTotal + additionalDuration) > 86400) {
      alert("Bu mümkün değil! Bir gün 24 saatten fazla olamaz.");
      return false;
    }
    return true;
  };

  const addLog = (newLog: ActivityLog) => {
    setLogs(prev => [...prev, newLog]);
  };

  const getAggregatedLogs = (logList: ActivityLog[]) => {
    const map = new Map<string, ActivityLog>();
    logList.forEach(log => {
      const key = `${log.date}-${log.type}-${log.title}-${log.status}`;
      if (map.has(key)) {
        const existing = map.get(key)!;
        map.set(key, {
          ...existing,
          duration: existing.duration + log.duration,
          caloriesBurned: (existing.caloriesBurned || 0) + (log.caloriesBurned || 0),
          distance: (existing.distance || 0) + (log.distance || 0),
          steps: (existing.steps || 0) + (log.steps || 0)
        });
      } else {
        map.set(key, { ...log });
      }
    });
    return Array.from(map.values());
  };

  const handleUpdateLog = (updatedLog: ActivityLog) => {
    setLogs(prev => prev.map(l => l.id === updatedLog.id ? updatedLog : l));
    setLogToEdit(null);
  };

  const handleDeleteLog = (id: string) => {
    if (window.confirm("Bu kaydı silmek istediğinize emin misiniz?")) {
      setLogs(prev => prev.filter(l => l.id !== id));
      setLogToEdit(null);
    }
  };

  const resetTimer = () => {
    setIsTimerActive(false);
    if (timerMode === 'countdown') {
       setTimerTime(initialCountdown);
    } else {
       setTimerTime(0);
    }
  };

  const saveTimerSession = () => {
    if (!activeProfile) return;
    
    const durationToLog = timerMode === 'countdown' ? (initialCountdown - timerTime) : timerTime;

    if (durationToLog < 60) { 
      alert("Süre çok kısa! En az 1 dakika çalışmalısınız."); 
      return; 
    }

    const isFuture = globalDateSelection > getTodayDate();
    if (!checkTimeLimit(globalDateSelection, durationToLog)) return;

    let status = ActivityStatus.COMPLETED;
    if (isFuture) status = ActivityStatus.GOAL;

    const newLog: ActivityLog = {
      id: generateId(),
      profileId: activeProfile.id,
      title: timerSubject,
      duration: durationToLog,
      date: globalDateSelection,
      type: ActivityType.STUDY,
      status: status
    };
    
    addLog(newLog);
    
    // Reset logic after save
    setIsTimerActive(false);
    setIsFocusMode(false);
    if (timerMode === 'countdown') {
       setTimerTime(initialCountdown);
    } else {
       setTimerTime(0);
    }
    alert("Çalışma kaydedildi!");
  };

  const validateProfileData = (data: Omit<UserProfile, 'id'>): { valid: boolean, error?: string } => {
    const dob = new Date(data.birthDate);
    const today = new Date();
    if (dob.getFullYear() < 1920) {
      return { valid: false, error: "Doğum tarihi 1920'den önce olamaz." };
    }
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    if (age < 7) {
      return { valid: false, error: "Uygun değil: Uygulamayı kullanmak için en az 7 yaşında olmalısınız." };
    }
    return { valid: true };
  };

  const handleCreateProfile = (data: Omit<UserProfile, 'id'>) => {
    const validation = validateProfileData(data);
    if (!validation.valid) {
      alert(validation.error);
      return;
    }
    const newProfile: UserProfile = { 
      ...data, 
      id: generateId(),
      customSubjects: ['Genel', 'Kitap', 'Ders'],
      customSports: ['Koşu', 'Yürüyüş', 'Yüzme', 'Bisiklet']
    };
    setProfiles([...profiles, newProfile]);
    setActiveProfileId(newProfile.id);
    setShowProfileModal(false);
  };

  const handleUpdateProfile = (data: Omit<UserProfile, 'id'>) => {
    if (!activeProfileId) return;
    const validation = validateProfileData(data);
    if (!validation.valid) {
      alert(validation.error);
      return;
    }
    setProfiles(prev => prev.map(p => p.id === activeProfileId ? { ...p, ...data } : p));
    setIsEditingProfile(false);
    setShowProfileModal(false);
    alert("Profil güncellendi!");
  };

  const handleDeleteProfile = () => {
    if (!activeProfileId) return;
    const newProfiles = profiles.filter(p => p.id !== activeProfileId);
    const newLogs = logs.filter(l => l.profileId !== activeProfileId);
    setProfiles(newProfiles);
    setLogs(newLogs);
    if (newProfiles.length > 0) {
      setActiveProfileId(newProfiles[0].id);
    } else {
      setActiveProfileId(null);
      setShowProfileModal(true);
    }
    setShowDeleteConfirm(false);
  };

  const updateProfileStats = (stats: Partial<UserProfile>) => {
    if (!activeProfileId) return;
    setProfiles(profiles.map(p => p.id === activeProfileId ? { ...p, ...stats } : p));
  };

  const navigateToDateAction = (type: 'work' | 'sport' | 'sleep') => {
    setActiveView(type);
    setShowCalendarActionModal(false);
  };

  const isBirthday = useMemo(() => {
    if (!activeProfile) return false;
    const today = new Date();
    const dob = new Date(activeProfile.birthDate);
    return dob.getDate() === today.getDate() && dob.getMonth() === today.getMonth();
  }, [activeProfile]);

  const showBirthdayBanner = useMemo(() => {
    if (!isBirthday || !activeProfile || activeView !== 'dashboard') return false;
    const dismissedYear = localStorage.getItem(`birthday_dismissed_${activeProfile.id}`);
    return dismissedYear !== new Date().getFullYear().toString() && !birthdayDismissed;
  }, [isBirthday, activeProfile, birthdayDismissed, activeView]);

  const dismissBirthday = (foreverThisYear: boolean) => {
    setBirthdayDismissed(true);
    if (foreverThisYear && activeProfile) {
      localStorage.setItem(`birthday_dismissed_${activeProfile.id}`, new Date().getFullYear().toString());
    }
  };

  const handleSleepConflictChoice = (choice: 'sum' | 'overwrite') => {
    if (!pendingSleepLog || !activeProfileId) return;
    if (choice === 'overwrite') {
      const logsWithoutOldSleep = logs.filter(l => !(l.profileId === activeProfileId && l.date === pendingSleepLog.date && l.type === ActivityType.SLEEP));
      const otherDuration = logsWithoutOldSleep.filter(l => l.date === pendingSleepLog.date).reduce((acc, curr) => acc + curr.duration, 0);
      if ((otherDuration + pendingSleepLog.duration) > 86400) {
         alert("Bu mümkün değil! Bir gün 24 saatten fazla olamaz.");
         setPendingSleepLog(null);
         setShowSleepConflictModal(false);
         return;
      }
      setLogs([...logsWithoutOldSleep, pendingSleepLog]);
    } else {
      if (!checkTimeLimit(pendingSleepLog.date, pendingSleepLog.duration)) {
         setPendingSleepLog(null);
         setShowSleepConflictModal(false);
         return;
      }
      addLog(pendingSleepLog);
    }
    setPendingSleepLog(null);
    setShowSleepConflictModal(false);
    alert("Uyku verisi güncellendi.");
  };

  const ProfileForm = ({ initialData, onSubmit, isEdit = false }: any) => {
     const [name, setName] = useState(initialData?.name || '');
     const [dob, setDob] = useState(initialData?.birthDate || '');
     const [gender, setGender] = useState<'male'|'female'>(initialData?.gender || 'male');
     const [height, setHeight] = useState(initialData?.height || 170);
     const [weight, setWeight] = useState(initialData?.weight || 70);

     return (
        <div className="space-y-4">
           <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center">{isEdit ? 'Profili Düzenle' : 'Profil Oluştur'}</h2>
           <input placeholder="İsim" value={name} onChange={e => setName(e.target.value)} className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded text-gray-900 dark:text-white"/>
           <div>
              <label className="text-xs text-gray-500 dark:text-gray-400">Doğum Tarihi</label>
              <input type="date" value={dob} onChange={e => setDob(e.target.value)} className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded text-gray-900 dark:text-white"/>
           </div>
           <div className="flex gap-4">
              <button onClick={() => setGender('male')} className={`flex-1 p-3 rounded border ${gender === 'male' ? 'bg-blue-100 dark:bg-blue-500/20 border-blue-500 text-blue-800 dark:text-blue-300' : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400'}`}>Erkek</button>
              <button onClick={() => setGender('female')} className={`flex-1 p-3 rounded border ${gender === 'female' ? 'bg-pink-100 dark:bg-pink-500/20 border-pink-500 text-pink-800 dark:text-pink-300' : 'border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400'}`}>Kadın</button>
           </div>
           <div className="flex gap-4">
              <div className="flex-1">
                 <label className="text-xs text-gray-500 dark:text-gray-400">Boy (cm)</label>
                 <input type="number" min="0" step="0.1" value={height} onChange={e => setHeight(validateNonNegative(Number(e.target.value)))} className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded text-gray-900 dark:text-white"/>
              </div>
              <div className="flex-1">
                 <label className="text-xs text-gray-500 dark:text-gray-400">Kilo (kg)</label>
                 <input type="number" min="0" step="0.1" value={weight} onChange={e => setWeight(validateNonNegative(Number(e.target.value)))} className="w-full p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded text-gray-900 dark:text-white"/>
              </div>
           </div>
           <button 
             onClick={() => onSubmit({name, birthDate: dob, gender, height, weight})}
             disabled={!name || !dob}
             className="w-full bg-indigo-600 text-white p-4 rounded-xl font-bold hover:bg-indigo-500 disabled:opacity-50"
           >
             {isEdit ? 'Kaydet' : 'Başla'}
           </button>
        </div>
     );
  };

  const EditLogModal = () => {
    if (!logToEdit) return null;
    const [editDuration, setEditDuration] = useState(logToEdit.duration / 60);
    const [editDate, setEditDate] = useState(logToEdit.date);
    
    const saveEdit = () => {
      const isPast = editDate < getTodayDate();
      const isFuture = editDate > getTodayDate();
      const newDurationSeconds = logToEdit.type === ActivityType.SLEEP ? editDuration * 3600 : editDuration * 60;
      if (!checkTimeLimit(editDate, newDurationSeconds, logToEdit.id)) return;

      let newStatus = logToEdit.status;
      if (isFuture) newStatus = ActivityStatus.GOAL;
      else if (logToEdit.type === ActivityType.SLEEP) newStatus = ActivityStatus.COMPLETED; 
      else if (newStatus === ActivityStatus.GOAL && isPast) newStatus = ActivityStatus.COMPLETED; 

      handleUpdateLog({
        ...logToEdit,
        duration: newDurationSeconds, 
        date: editDate,
        status: newStatus
      });
    };

    return (
       <Modal onClose={() => setLogToEdit(null)}>
          <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Kaydı Düzenle: {logToEdit.title}</h3>
          <div className="space-y-4">
             <div>
               <label className="block text-sm text-gray-600 dark:text-gray-400">Tarih</label>
               <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
             </div>
             <div>
               <label className="block text-sm text-gray-600 dark:text-gray-400">Süre ({logToEdit.type === ActivityType.SLEEP ? 'Saat' : 'Dakika'})</label>
               {logToEdit.type === ActivityType.SLEEP ? (
                  <input type="number" step="0.1" value={(editDuration / 60).toFixed(1)} onChange={e => setEditDuration(Number(e.target.value) * 60)} className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
               ) : (
                  <input type="number" value={Math.round(editDuration)} onChange={e => setEditDuration(Number(e.target.value))} className="w-full p-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-gray-900 dark:text-white"/>
               )}
             </div>
             <div className="flex gap-2">
                <button onClick={() => handleDeleteLog(logToEdit.id)} className="flex-1 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 py-2 rounded">Sil</button>
                <button onClick={saveEdit} className="flex-1 bg-indigo-600 text-white py-2 rounded hover:bg-indigo-500">Kaydet</button>
             </div>
          </div>
       </Modal>
    );
  }

  const selectedDateLogs = logs.filter(l => l.profileId === activeProfileId && l.date === globalDateSelection);
  const displayLogs = getAggregatedLogs(selectedDateLogs);

  return (
    <div className={theme}>
      <div className="min-h-screen bg-gray-50 dark:bg-[#0f172a] text-gray-900 dark:text-gray-200 font-sans selection:bg-indigo-500/30 pb-20 transition-colors duration-500">
        
        {showDeleteConfirm && (
           <ConfirmModal 
              message={`"${activeProfile?.name}" profilini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`}
              onConfirm={handleDeleteProfile}
              onCancel={() => setShowDeleteConfirm(false)}
           />
        )}

        {showSleepConflictModal && (
           <Modal onClose={() => setShowSleepConflictModal(false)}>
              <div className="text-center">
                 <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Bu tarihte zaten uyku verisi var</h3>
                 <p className="text-gray-600 dark:text-gray-400 mb-6">Yeni veriyi mevcut verinin üzerine mi eklemek istersiniz, yoksa mevcut veriyi silip yenisini mi yazmak istersiniz?</p>
                 <div className="flex gap-4 justify-center">
                    <button onClick={() => handleSleepConflictChoice('overwrite')} className="px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-200">Yerine Yaz (Sil ve Ekle)</button>
                    <button onClick={() => handleSleepConflictChoice('sum')} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500">Üzerine Ekle (Topla)</button>
                 </div>
              </div>
           </Modal>
        )}

        {showCalendarActionModal && (
          <Modal onClose={() => setShowCalendarActionModal(false)}>
             <div className="space-y-6">
                <div className="text-center border-b border-gray-200 dark:border-gray-700 pb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{new Date(globalDateSelection).toLocaleDateString('tr-TR', { dateStyle: 'full'})}</h3>
                  <div className="flex justify-center gap-3">
                      <button onClick={() => navigateToDateAction('work')} className="px-4 py-2 bg-indigo-600 rounded-lg hover:bg-indigo-500 text-white text-sm">💼 Çalışma Ekle</button>
                      <button onClick={() => navigateToDateAction('sport')} className="px-4 py-2 bg-emerald-600 rounded-lg hover:bg-emerald-500 text-white text-sm">💪 Spor Ekle</button>
                      {globalDateSelection <= getTodayDate() && (
                         <button onClick={() => navigateToDateAction('sleep')} className="px-4 py-2 bg-purple-600 rounded-lg hover:bg-purple-500 text-white text-sm">🌙 Uyku Ekle</button>
                      )}
                  </div>
                </div>

                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                   {displayLogs.map((l, i) => (
                      <div key={i} className="bg-gray-100 dark:bg-gray-800 p-3 rounded flex justify-between items-center">
                         <div>
                            <div className="text-gray-900 dark:text-white font-medium">{l.title}</div>
                            <div className="text-xs text-gray-500">{l.type} • {l.status}</div>
                         </div>
                         <div className="flex items-center gap-2">
                            <div className="text-sm text-gray-600 dark:text-gray-300">
                               {l.type === ActivityType.SLEEP ? `${(l.duration/3600).toFixed(1)} sa` : `${Math.floor(l.duration/60)} dk`}
                            </div>
                         </div>
                      </div>
                   ))}
                   {displayLogs.length === 0 && <div className="text-center text-gray-500">Kayıt yok.</div>}
                </div>
             </div>
          </Modal>
        )}

        {showProfileModal && (
           <Modal onClose={() => { if(profiles.length > 0 && !isEditingProfile) setShowProfileModal(false); else setIsEditingProfile(false); }}>
              <ProfileForm 
                initialData={isEditingProfile ? activeProfile : undefined} 
                isEdit={isEditingProfile}
                onSubmit={isEditingProfile ? handleUpdateProfile : handleCreateProfile} 
              />
           </Modal>
        )}

        {logToEdit && <EditLogModal />}

        {/* Background */}
        <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-300/20 dark:bg-indigo-900/20 rounded-full blur-[100px] animate-blob"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-emerald-300/20 dark:bg-emerald-900/20 rounded-full blur-[100px] animate-blob animation-delay-2000"></div>
        </div>

        {/* Focus Mode Overlay */}
        {isFocusMode && (
           <FocusModeView 
             timerSubject={timerSubject}
             timerTime={timerTime}
             isTimerActive={isTimerActive}
             setIsTimerActive={setIsTimerActive}
             saveTimerSession={saveTimerSession}
             setIsFocusMode={setIsFocusMode}
             activeSoundId={activeSoundId}
             toggleSound={toggleSound}
             resetTimer={resetTimer}
           />
        )}

        {/* Header */}
        <header className={`sticky top-0 z-40 bg-white/80 dark:bg-[#0f172a]/80 backdrop-blur-lg border-b border-gray-200 dark:border-gray-800 mb-8 transition-colors duration-500 ${isFocusMode ? 'hidden' : ''}`}>
           <div className="container mx-auto px-4 py-4 flex justify-between items-center">
              <div className="flex items-center gap-3">
                 <CoreGoalLogo />
                 <h1 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-emerald-500">
                    CoreGoal
                 </h1>
              </div>
              
              <div className="flex items-center gap-4">
                <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                   {theme === 'dark' ? '🌞' : '🌙'}
                </button>
                {activeProfile && (
                   <div className="relative group">
                      <button className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 px-3 py-1.5 rounded-full transition-colors">
                         <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-xs text-white">{activeProfile.name[0]}</div>
                         <span className="text-sm font-medium text-gray-800 dark:text-white">{activeProfile.name}</span>
                         <svg className="w-4 h-4 text-gray-500 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                      </button>
                      <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all transform translate-y-2 group-hover:translate-y-0 z-50">
                         {profiles.map(p => (
                            <button key={p.id} onClick={() => setActiveProfileId(p.id)} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 first:rounded-t-xl text-gray-800 dark:text-gray-300">{p.name}</button>
                         ))}
                         <div className="border-t border-gray-200 dark:border-gray-700 my-1"></div>
                         <button onClick={() => setShowProfileModal(true)} className="w-full text-left px-4 py-2 text-sm text-emerald-600 dark:text-emerald-400 hover:bg-gray-100 dark:hover:bg-gray-700">+ Yeni Profil</button>
                         <button onClick={() => { setIsEditingProfile(true); setShowProfileModal(true); }} className="w-full text-left px-4 py-2 text-sm text-blue-600 dark:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700">Profili Düzenle</button>
                         <button onClick={() => setShowDeleteConfirm(true)} className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700 last:rounded-b-xl">Profili Sil</button>
                      </div>
                   </div>
                )}
              </div>
           </div>
        </header>

        <div className={`container mx-auto px-4 max-w-6xl ${isFocusMode ? 'hidden' : ''}`}>
           {/* Navigation Tabs */}
           <div className="grid grid-cols-4 md:grid-cols-8 gap-2 mb-8 overflow-x-auto pb-2 min-w-full">
              <TabButton active={activeView === 'dashboard'} onClick={() => setActiveView('dashboard')} colorClass="bg-blue-600" icon="🏠">Ana</TabButton>
              <TabButton active={activeView === 'calendar'} onClick={() => setActiveView('calendar')} colorClass="bg-orange-600" icon="📅">Takvim</TabButton>
              <TabButton active={activeView === 'work'} onClick={() => setActiveView('work')} colorClass="bg-indigo-600" icon="💼">Çalışma</TabButton>
              <TabButton active={activeView === 'sport'} onClick={() => setActiveView('sport')} colorClass="bg-emerald-600" icon="💪">Spor</TabButton>
              <TabButton active={activeView === 'body'} onClick={() => setActiveView('body')} colorClass="bg-teal-600" icon="🧘">Vücut</TabButton>
              <TabButton active={activeView === 'sleep'} onClick={() => setActiveView('sleep')} colorClass="bg-purple-600" icon="🌙">Uyku</TabButton>
              <TabButton active={activeView === 'analytics'} onClick={() => setActiveView('analytics')} colorClass="bg-pink-600" icon="📊">Analiz</TabButton>
              <TabButton active={activeView === 'manage'} onClick={() => setActiveView('manage')} colorClass="bg-gray-600" icon="⚙️">Yönet</TabButton>
           </div>

           {/* Content Area */}
           <main className="min-h-[500px]">
              {activeView === 'dashboard' && <DashboardView activeProfile={activeProfile} logs={logs} isBirthday={isBirthday} showBirthdayBanner={showBirthdayBanner} dismissBirthday={dismissBirthday} setActiveView={setActiveView} setGlobalDateSelection={setGlobalDateSelection} />}
              {/* Fix: passed setTimerTime to WorkView */}
              {activeView === 'work' && <WorkView activeProfile={activeProfile} timerTime={timerTime} setTimerTime={setTimerTime} isTimerActive={isTimerActive} setIsTimerActive={setIsTimerActive} saveTimerSession={saveTimerSession} timerSubject={timerSubject} setTimerSubject={setTimerSubject} setIsFocusMode={setIsFocusMode} activeSoundId={activeSoundId} toggleSound={toggleSound} currentSubjects={currentSubjects} addLog={addLog} checkTimeLimit={checkTimeLimit} globalDateSelection={globalDateSelection} updateProfileStats={updateProfileStats} timerMode={timerMode} setTimerMode={setTimerMode} setInitialCountdown={setInitialCountdown} resetTimer={resetTimer} />}
              {activeView === 'sport' && <SportView activeProfile={activeProfile} currentSports={currentSports} globalDateSelection={globalDateSelection} addLog={addLog} checkTimeLimit={checkTimeLimit} updateProfileStats={updateProfileStats} />}
              {activeView === 'body' && <BodyView activeProfile={activeProfile} updateProfileStats={updateProfileStats} />}
              {activeView === 'sleep' && <SleepView activeProfile={activeProfile} activeProfileId={activeProfileId} logs={logs} globalDateSelection={globalDateSelection} checkTimeLimit={checkTimeLimit} addLog={addLog} setPendingSleepLog={setPendingSleepLog} setShowSleepConflictModal={setShowSleepConflictModal} />}
              {activeView === 'calendar' && <CalendarView logs={logs} activeProfileId={activeProfileId} activeProfile={activeProfile} setGlobalDateSelection={setGlobalDateSelection} setShowCalendarActionModal={setShowCalendarActionModal} getAggregatedLogs={getAggregatedLogs} />}
              {activeView === 'analytics' && <AnalyticsView activeProfileId={activeProfileId} logs={logs} getAggregatedLogs={getAggregatedLogs} />}
              {activeView === 'manage' && <ManageView activeProfile={activeProfile} updateProfileStats={updateProfileStats} currentSubjects={currentSubjects} currentSports={currentSports} />}
           </main>

           <footer className="mt-12 py-8 border-t border-gray-200 dark:border-gray-800 text-center">
             <p className="text-gray-500 dark:text-gray-400 italic text-lg font-serif animate-fade-in">
               "{QUOTES[activeView] || "Hayatını planla, planını yaşa."}"
             </p>
           </footer>
        </div>
        
        {/* Global Audio Element - Outside conditional rendering to allow persistent looping */}
        <audio ref={audioRef} loop className="hidden" />
      </div>
    </div>
  );
}
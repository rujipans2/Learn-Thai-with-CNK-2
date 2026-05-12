import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { 
  Home, 
  BookOpen, 
  PenTool, 
  User, 
  Flame, 
  ChevronRight,
  Target,
  LogOut,
  Mail,
  ArrowRight,
  Lock,
  Volume2,
  Mic,
  CheckCircle2,
  XCircle,
  RefreshCw
} from 'lucide-react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  serverTimestamp,
  updateDoc
} from 'firebase/firestore';
import { auth, db } from './lib/firebase';

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Types
type TabType = 'home' | 'lessons' | 'practice' | 'profile';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface UserData {
  uid: string;
  email: string;
  goal: string;
  level: string;
  xp: number;
  streak: number;
  lastActivityDate?: any;
  achievements?: string[];
  completedLessons?: string[];
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  type: 'translate' | 'match' | 'scramble';
  thai?: string;
}

const QUIZ_DATA: Record<string, QuizQuestion[]> = {
  'greetings': [
    {
      id: 'q1',
      type: 'translate',
      question: 'How do you say "Hello" as a male speaker?',
      options: ['สวัสดีครับ', 'สวัสดีค่ะ', 'ขอบคุณครับ', 'สบายดีไหม'],
      correctAnswer: 'สวัสดีครับ'
    },
    {
      id: 'q2',
      type: 'match',
      question: 'Listen and pick the correct word for "Thank you"',
      thai: 'ขอบคุณครับ',
      options: ['kòp-kun-kráp', 'sa-wat-dee-kráp', 'hǐu kâao láew', 'mâi bpen rai'],
      correctAnswer: 'kòp-kun-kráp'
    },
    {
      id: 'q3',
      type: 'scramble',
      question: 'Rearrange to say "I am hungry"',
      options: ['หิว', 'แล้ว', 'ข้าว'],
      correctAnswer: 'หิวข้าวแล้ว',
      thai: 'หิวข้าวแล้ว'
    }
  ]
};

interface Phrase {
  id: string;
  thai: string;
  rm: string;
  eng: string;
}

interface Lesson {
  id: string;
  category: string;
  title: string;
  icon: string;
  status: 'locked' | 'unlocked';
  progress: number;
  phrases: Phrase[];
}

const LESSONS_DATA: Lesson[] = [
  {
    id: 'greetings',
    category: 'Basics',
    title: 'Greeting Everyone',
    icon: '👋',
    status: 'unlocked',
    progress: 100,
    phrases: [
      { id: 'g1', thai: "สวัสดีครับ", rm: "sa-wat-dee-kráp", eng: "Hello (Male)" },
      { id: 'g2', thai: "สวัสดีค่ะ", rm: "sa-wat-dee-kâ", eng: "Hello (Female)" },
      { id: 'g3', thai: "ขอบคุณครับ", rm: "kòp-kun-kráp", eng: "Thank you (Male)" },
      { id: 'g4', thai: "หิวข้าวแล้ว", rm: "hǐu kâao láew", eng: "I'm hungry" },
    ]
  },
  {
    id: 'cafe',
    category: 'Eating Out',
    title: 'At the Cafe',
    icon: '☕',
    status: 'unlocked',
    progress: 30,
    phrases: [
      { id: 'c1', thai: "สั่งกาแฟหน่อยครับ", rm: "sàng gaa-fae nòi kráp", eng: "I'd like to order coffee" },
      { id: 'c2', thai: "เอาลาเต้เย็นครับ", rm: "ao laa-têe yen kráp", eng: "I'll have an iced latte" },
      { id: 'c3', thai: "หวานน้อย", rm: "wǎan nòi", eng: "Less sweet" },
      { id: 'c4', thai: "เท่าไหร่ครับ", rm: "tâo-rài kráp", eng: "How much?" },
    ]
  },
  {
    id: '711',
    category: 'Daily Life',
    title: '7-11 Essentials',
    icon: '🏪',
    status: 'locked',
    progress: 0,
    phrases: [
      { id: 's1', thai: "รับถุงไหมครับ", rm: "ráp tǔng mǎi kráp", eng: "Do you want a bag?" },
      { id: 's2', thai: "เวฟไหมครับ", rm: "wéep mǎi kráp", eng: "Do you want it heated?" },
      { id: 's3', thai: "ไม่เป็นไรครับ", rm: "mâi bpen rai kráp", eng: "No thank you" },
    ]
  }
];

// Components
const Mascot = ({ mood = 'happy', bubble }: { mood?: 'happy' | 'thinking' | 'celebrating'; bubble?: string }) => {
  const getEmoji = () => {
    switch (mood) {
      case 'celebrating': return '🥳';
      case 'thinking': return '🤔';
      default: return '🐘';
    }
  };

  return (
    <div className="relative flex flex-col items-center">
      <AnimatePresence>
        {bubble && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute -top-12 bg-white px-4 py-2 rounded-2xl shadow-md border border-primary-peach text-xs font-bold text-thai-gray whitespace-nowrap z-10"
          >
            {bubble}
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-r border-b border-primary-peach rotate-45" />
          </motion.div>
        )}
      </AnimatePresence>
      <motion.div
        animate={{ 
          y: mood === 'celebrating' ? [0, -20, 0] : [0, -10, 0],
          rotate: mood === 'celebrating' ? [0, 10, -10, 0] : 0
        }}
        transition={{ 
          duration: mood === 'celebrating' ? 0.5 : 3, 
          repeat: Infinity, 
          ease: "easeInOut" 
        }}
        className="text-6xl cursor-default"
      >
        {getEmoji()}
      </motion.div>
    </div>
  );
};

const Header = ({ streak, onLogout, title, onBack }: { streak: number; onLogout: () => void; title?: string; onBack?: () => void }) => (
  <header className="flex items-center justify-between px-8 pt-10 md:pt-6 pb-6 w-full shrink-0 safe-top">
    <div className="flex items-center space-x-3">
      {onBack ? (
        <button onClick={onBack} className="p-2 rounded-xl bg-white border border-primary-peach shadow-sm">
          <ChevronRight className="w-5 h-5 text-thai-gray rotate-180" />
        </button>
      ) : (
        <>
          <div className="w-12 h-12 rounded-2xl bg-primary-peach flex items-center justify-center text-3xl shadow-sm">🐘</div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest font-bold text-thai-gray/50">My Spirit Guide</span>
            <span className="font-bold text-thai-gray">Phrai</span>
          </div>
        </>
      )}
    </div>
    
    {title && <h2 className="font-bold text-thai-gray opacity-80">{title}</h2>}

    <div className="flex items-center space-x-2">
      <div className="bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full border border-primary-peach flex items-center space-x-2 shadow-sm">
        <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
        <span className="font-bold text-thai-gray text-sm">{streak} Days</span>
      </div>
      {!onBack && (
        <button 
          onClick={onLogout}
          className="p-2 rounded-full bg-white border border-gray-100 shadow-sm text-gray-400 hover:text-red-500 transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      )}
    </div>
  </header>
);

const BottomNav = ({ activeTab, onTabChange }: { activeTab: TabType; onTabChange: (tab: TabType) => void }) => {
  const tabs: { id: TabType; label: string; icon: any }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'lessons', label: 'Lessons', icon: BookOpen },
    { id: 'practice', label: 'Practice', icon: PenTool },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav className="md:hidden px-6 py-4 pb-8 mt-auto shrink-0 safe-bottom">
      <div className="bg-white rounded-[32px] p-2 flex items-center justify-around shadow-2xl border border-thai-gray/5">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center justify-center transition-all duration-300 relative px-4 py-2.5 rounded-[24px] ${
                isActive ? 'bg-primary-yellow text-thai-gray' : 'text-thai-gray/30 hover:text-thai-gray/50'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'mr-2' : ''}`} />
              {isActive && (
                <motion.span 
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  className="text-xs font-bold whitespace-nowrap overflow-hidden"
                >
                  {tab.label}
                </motion.span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

const SideNav = ({ activeTab, onTabChange, streak, onLogout }: { 
  activeTab: TabType; 
  onTabChange: (tab: TabType) => void;
  streak: number;
  onLogout: () => void;
}) => {
  const tabs: { id: TabType; label: string; icon: any }[] = [
    { id: 'home', label: 'Dashboard', icon: Home },
    { id: 'lessons', label: 'Course Library', icon: BookOpen },
    { id: 'practice', label: 'Speaking Lab', icon: PenTool },
    { id: 'profile', label: 'My Progress', icon: User },
  ];

  return (
    <nav className="hidden md:flex flex-col w-64 bg-white border-r border-thai-gray/5 p-8 h-full space-y-10 shrink-0">
      <div className="flex items-center space-x-4 px-2">
        <div className="w-14 h-14 rounded-2xl bg-primary-peach flex items-center justify-center shadow-sm relative shrink-0">
          <div className="text-3xl">🐘</div>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] uppercase tracking-widest font-black text-thai-gray/30">My Spirit Guide</span>
          <span className="font-black text-thai-gray text-lg -mt-1 underline decoration-primary-yellow decoration-4 underline-offset-4">Phrai</span>
        </div>
      </div>

      <div className="flex-1 space-y-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`w-full flex items-center space-x-4 px-5 py-4 rounded-2xl transition-all duration-200 group ${
                isActive 
                  ? 'bg-primary-yellow text-thai-gray shadow-md shadow-primary-yellow/20' 
                  : 'text-thai-gray/40 hover:bg-primary-cream hover:text-thai-gray'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-thai-gray' : 'group-hover:text-thai-gray'}`} />
              <span className="font-bold text-sm">{tab.label}</span>
              {isActive && (
                <motion.div 
                  layoutId="active-pill"
                  className="ml-auto w-1.5 h-1.5 rounded-full bg-thai-gray"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="space-y-4 pt-8 border-t border-thai-gray/5">
        <div className="bg-primary-cream/50 px-4 py-3 rounded-2xl flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
            <span className="font-bold text-thai-gray text-xs">{streak} Day Streak</span>
          </div>
        </div>
        <button 
          onClick={onLogout}
          className="w-full flex items-center space-x-4 px-5 py-4 rounded-2xl text-thai-gray/40 hover:bg-red-50 hover:text-red-500 transition-all font-bold text-sm"
        >
          <LogOut className="w-5 h-5" />
          <span>Sign Out</span>
        </button>
      </div>
    </nav>
  );
};

// Login View
const LoginView = () => {
  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col items-center justify-center p-8 space-y-12"
    >
      <div className="text-center space-y-4">
        <motion.div 
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          className="text-8xl mb-8"
        >
          🐘
        </motion.div>
        <h1 className="text-3xl font-extrabold text-thai-gray">ThaiPal 🙏</h1>
        <h2 className="text-xl font-bold text-thai-gray/80">Your Thai Journey Starts Here</h2>
        <p className="text-gray-500 max-w-[240px] mx-auto text-sm">
          Join thousands of learners mastering the language of smiles.
        </p>
      </div>

      <div className="w-full space-y-4 pt-8">
        <button 
          onClick={handleGoogleLogin}
          className="w-full bg-primary-yellow hover:bg-yellow-400 text-thai-gray font-bold py-4 rounded-3xl shadow-lg shadow-primary-yellow/20 flex items-center justify-center space-x-3 transition-all active:scale-95"
        >
          <span className="text-xl">G</span>
          <span>Sign in with Google</span>
        </button>
        <button className="w-full bg-white border border-gray-100 text-thai-gray/60 font-bold py-4 rounded-3xl flex items-center justify-center space-x-3 hover:bg-gray-50 transition-all">
          <Mail className="w-5 h-5" />
          <span>Continue with Email</span>
        </button>
      </div>
    </motion.div>
  );
};

// Onboarding Flow
const OnboardingFlow = ({ onComplete }: { onComplete: (data: Partial<UserData>) => void; key?: string }) => {
  const [step, setStep] = useState(1);
  const [selections, setSelections] = useState<Partial<UserData>>({});

  const goals = [
    { id: 'Travel', label: 'Travel', icon: '✈️' },
    { id: 'Living in Thailand', label: 'Living', icon: '🏠' },
    { id: 'Family/Friends', label: 'Family/Friends', icon: '❤️' },
    { id: 'Work', label: 'Work', icon: '💼' }
  ];

  const levels = [
    { id: 'Absolute Beginner', label: 'Absolute Beginner', icon: '🐣', desc: 'Starting from scratch' },
    { id: 'Know some words', label: 'Know some words', icon: '🐥', desc: 'Some Thai basics' },
    { id: 'Can hold a conversation', label: 'Intermediate', icon: '🦅', desc: 'Speak basics fluently' }
  ];

  const handleSelection = (field: string, value: string) => {
    const updated = { ...selections, [field]: value };
    setSelections(updated);
    if (step < 2) {
      setStep(step + 1);
    } else {
      onComplete(updated);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex-1 p-8 space-y-8 flex flex-col"
    >
      <div className="flex justify-between items-center shrink-0">
        <div className="flex space-x-1">
          {[1, 2].map((i) => (
            <div key={i} className={`h-1.5 w-12 rounded-full ${step >= i ? 'bg-primary-yellow' : 'bg-gray-200'}`} />
          ))}
        </div>
        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Step {step} of 2</span>
      </div>

      <AnimatePresence mode="wait">
        {step === 1 ? (
          <motion.div 
            key="step1"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="space-y-6 flex-1 overflow-y-auto pr-2 scrollbar-hide"
          >
            <div>
              <h2 className="text-2xl font-bold text-thai-gray">What is your goal?</h2>
              <p className="text-gray-500 text-sm mt-1">We'll tailor your lessons accordingly.</p>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {goals.map((g) => (
                <button
                  key={g.id}
                  onClick={() => handleSelection('goal', g.id)}
                  className="flex items-center p-5 bg-white border border-gray-100 rounded-3xl hover:border-primary-yellow hover:shadow-md transition-all group text-left"
                >
                  <span className="text-3xl mr-4">{g.icon}</span>
                  <span className="flex-1 font-bold text-thai-gray">{g.label}</span>
                  <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-primary-yellow transition-colors" />
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="step2"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="space-y-6 flex-1 overflow-y-auto pr-2 scrollbar-hide"
          >
            <div>
              <h2 className="text-2xl font-bold text-thai-gray">Starting level</h2>
              <p className="text-gray-500 text-sm mt-1">Where should we begin?</p>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {levels.map((l) => (
                <button
                  key={l.id}
                  onClick={() => handleSelection('level', l.id)}
                  className="flex items-center p-5 bg-white border border-gray-100 rounded-3xl hover:border-primary-yellow hover:shadow-md transition-all group text-left"
                >
                  <span className="text-3xl mr-4">{l.icon}</span>
                  <div className="flex-1">
                    <p className="font-bold text-thai-gray">{l.label}</p>
                    <p className="text-xs text-gray-500">{l.desc}</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-primary-yellow transition-colors" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// Screens
const HomeScreen = ({ userData, onLessonSelect }: { userData: UserData; onLessonSelect: (lesson: Lesson) => void; key?: string }) => {
  const currentXP = userData.xp || 0;
  const level = Math.floor(currentXP / 100) + 1;
  const xpInLevel = currentXP % 100;
  
  const achievements = [
    { id: '1', title: 'First Word', icon: '🐣', active: (userData.completedLessons?.length || 0) > 0 },
    { id: '2', title: '3-Day Streak', icon: '🔥', active: (userData.streak || 0) >= 3 },
    { id: '3', title: 'Quiz Master', icon: '🎓', active: (userData.xp || 0) > 500 },
  ];

  const recommendedLesson = LESSONS_DATA[1]; // Cafe Thai as default recommendation

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6 px-4 md:px-12 flex-1 overflow-y-auto pb-32 scrollbar-hide md:pt-10 h-full"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-4 md:px-0">
        <div className="space-y-1">
          <h1 className="text-3xl md:text-5xl font-extrabold text-thai-gray font-thai leading-tight">Sawatdee! 🙏</h1>
          <p className="text-thai-gray/60 md:text-lg">Ready to learn Thai today?</p>
        </div>
        <div className="hidden md:block">
          <Mascot mood="happy" bubble="You're doing great!" />
        </div>
        <div className="block md:hidden self-end">
          <Mascot mood="happy" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Level Card & Daily Goal */}
        <div className="p-6 md:p-8 rounded-[32px] md:rounded-[48px] bg-primary-yellow shadow-lg shadow-primary-yellow/20 relative overflow-hidden flex flex-col justify-center">
          <div className="relative z-10 space-y-6 md:space-y-8">
            <div className="flex justify-between items-end">
              <div className="space-y-1">
                <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-thai-gray/60">Daily Progress</p>
                <h2 className="text-xl md:text-3xl font-bold text-thai-gray">Level {level} - {userData.level}</h2>
              </div>
              <div className="text-right">
                <span className="text-3xl md:text-5xl font-black text-thai-gray">{xpInLevel}</span>
                <span className="text-sm md:text-base font-bold text-thai-gray/60">/100 XP</span>
              </div>
            </div>
            <div className="w-full h-3 md:h-4 bg-white/40 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${xpInLevel}%` }}
                className="h-full bg-thai-gray rounded-full"
              />
            </div>
            <div className="flex justify-between items-center">
              <p className="text-xs md:text-sm font-medium text-thai-gray/70">Daily Goal: 50 XP</p>
              <div className="flex items-center gap-1 bg-white/30 px-3 py-1.5 rounded-full">
                <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
                <span className="text-[10px] md:text-xs font-bold text-thai-gray">{userData.streak} Day Streak</span>
              </div>
            </div>
          </div>
          <div className="absolute top-[-20px] right-[-20px] w-48 h-48 bg-white/10 rounded-full blur-3xl opacity-50"></div>
        </div>

        <div className="space-y-6">
          {/* Recommended Lesson */}
          <div className="bg-white p-6 rounded-[32px] border border-thai-gray/5 flex flex-col justify-between shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary-peach">Recommended for you</span>
                <h3 className="text-xl font-bold text-thai-gray">{recommendedLesson.title}</h3>
              </div>
              <div className="w-12 h-12 bg-primary-cream rounded-2xl flex items-center justify-center text-2xl">
                {recommendedLesson.icon}
              </div>
            </div>
            <p className="text-sm text-thai-gray/60 mb-4">Master common ordering phrases at a Thai cafe.</p>
            <button 
              onClick={() => onLessonSelect(recommendedLesson)}
              className="w-full py-3 bg-thai-gray text-white font-bold rounded-2xl flex items-center justify-center space-x-2 active:scale-95 transition-transform"
            >
              <span>Start Learning</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
         {/* Quick Stats Grid */}
         <div className="grid grid-cols-2 gap-4">
            <div className="bg-soft-mint p-6 rounded-[32px] border border-[#d4e4b9] flex flex-col justify-between min-h-[160px] group hover:shadow-md transition-all">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform">📖</div>
              <div className="space-y-1">
                <p className="font-bold text-thai-gray text-lg leading-tight">Lessons</p>
                <p className="text-sm text-thai-gray/60">{userData.completedLessons?.length || 0} completed</p>
              </div>
            </div>
            <div className="bg-primary-peach p-6 rounded-[32px] border border-[#f5d9cc] flex flex-col justify-between min-h-[160px] group hover:shadow-md transition-all">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform">🗣️</div>
              <div className="space-y-1">
                <p className="font-bold text-thai-gray text-lg leading-tight">Fluent Ratio</p>
                <p className="text-sm text-thai-gray/60">Practice lab</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-bold text-thai-gray text-xl px-1">Badges</h3>
            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
              {achievements.map((ach) => (
                <div key={ach.id} className={`flex-shrink-0 w-24 p-4 rounded-[32px] bg-white border border-thai-gray/5 shadow-sm flex flex-col items-center gap-3 transition-all ${ach.active ? 'opacity-100' : 'opacity-30 grayscale'}`}>
                  <div className="w-16 h-16 rounded-2xl bg-primary-cream flex items-center justify-center text-3xl">
                    {ach.icon}
                  </div>
                  <span className="text-[10px] md:text-xs font-black uppercase text-center text-thai-gray/60 leading-tight">{ach.title}</span>
                </div>
              ))}
            </div>
          </div>
      </div>
    </motion.div>
  );
};

const QuizView = ({ onComplete }: { onComplete: (xp: number) => void; key?: string }) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const quizQuestions = QUIZ_DATA['greetings'];
  const [answers, setAnswers] = useState<string[]>([]);
  const [showSummary, setShowSummary] = useState(false);
  const [wrongAnswerTrigger, setWrongAnswerTrigger] = useState(0);

  useEffect(() => {
    if (showSummary) {
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FFB5A7', '#FCD5CE', '#F8EDEB', '#FFE5D9']
      });
    }
  }, [showSummary]);

  const handleAnswer = (answer: string) => {
    const correct = quizQuestions[currentIdx].correctAnswer === answer;
    if (correct) {
      const newAnswers = [...answers, answer];
      setAnswers(newAnswers);
      if (currentIdx < quizQuestions.length - 1) {
        setCurrentIdx(currentIdx + 1);
      } else {
        setShowSummary(true);
      }
    } else {
      setWrongAnswerTrigger(prev => prev + 1);
    }
  };

  if (showSummary) {
    const totalXP = quizQuestions.length * 20;
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-6"
      >
        <Mascot mood="celebrating" bubble="You're a natural!" />
        
        <div className="space-y-2">
          <h2 className="text-3xl font-extrabold text-thai-gray">Excellent!</h2>
          <p className="text-thai-gray/60">You've mastered the basics.</p>
        </div>
        <div className="bg-primary-yellow/20 p-6 rounded-[32px] border border-primary-yellow w-full max-w-[240px]">
          <span className="text-xs font-bold uppercase tracking-widest text-thai-gray/50 block mb-1">XP Earned</span>
          <span className="text-4xl font-black text-thai-gray">+{totalXP}</span>
        </div>
        <button 
          onClick={() => onComplete(totalXP)}
          className="w-full bg-thai-gray text-white font-bold py-4 rounded-2xl active:scale-95 transition-transform"
        >
          Collect Rewards
        </button>
      </motion.div>
    );
  }
  const currentQ = quizQuestions[currentIdx];

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex-1 p-8 space-y-8 flex flex-col h-full overflow-hidden"
    >
      <div className="flex justify-between items-center shrink-0">
        <div className="flex space-x-1 flex-1 mr-4">
          {quizQuestions.map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full ${currentIdx >= i ? 'bg-primary-yellow' : 'bg-gray-200'}`} />
          ))}
        </div>
        <span className="text-xs font-bold text-gray-400">Step {currentIdx + 1}/{quizQuestions.length}</span>
      </div>

      <div className="space-y-8 flex-1 overflow-y-auto pr-2 scrollbar-hide">
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-primary-peach">{currentQ.type} quiz</span>
          <h2 className="text-2xl font-bold text-thai-gray leading-tight">{currentQ.question}</h2>
          {currentQ.thai && (
            <div className="bg-white p-6 rounded-[32px] border-2 border-thai-gray/5 text-center shadow-sm">
              <span className="text-4xl font-bold font-thai text-thai-gray">{currentQ.thai}</span>
            </div>
          )}
        </div>

        <div className="py-2">
          <Mascot mood="thinking" bubble="Choose the best one!" />
        </div>

        <motion.div 
          key={currentIdx + wrongAnswerTrigger}
          animate={wrongAnswerTrigger > 0 ? { x: [0, -10, 10, -10, 10, 0] } : {}}
          className="grid grid-cols-1 gap-3"
        >
          {currentQ.options.map((opt, i) => (
            <button
              key={i}
              onClick={() => handleAnswer(opt)}
              className="bg-white border-2 border-gray-100 p-6 rounded-[32px] font-bold text-thai-gray hover:border-primary-yellow hover:bg-primary-yellow/5 active:scale-[0.98] transition-all text-left flex items-center justify-between group shadow-sm"
            >
              <span className={currentQ.type === 'translate' ? 'font-thai text-xl' : 'text-lg'}>{opt}</span>
              <div className="w-8 h-8 rounded-full border-2 border-gray-100 group-hover:border-primary-yellow flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-primary-yellow opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </button>
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
};

const LessonsListView = ({ onLessonSelect }: { onLessonSelect: (lesson: Lesson) => void; key?: string }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex-1 overflow-y-auto px-6 md:px-12 space-y-8 pb-32 scrollbar-hide md:pt-10 max-w-5xl mx-auto w-full"
    >
      <div className="space-y-1 px-2 md:px-0">
        <h1 className="text-3xl md:text-5xl font-extrabold text-thai-gray leading-tight">Lessons Catalog</h1>
        <p className="text-thai-gray/60 md:text-lg">Pick your next challenge</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-6">
        {LESSONS_DATA.map((lesson) => {
          const isLocked = lesson.status === 'locked';
          return (
            <button
              key={lesson.id}
              disabled={isLocked}
              onClick={() => onLessonSelect(lesson)}
              className={`group flex items-center p-6 bg-white border-2 rounded-[40px] transition-all relative overflow-hidden ${
                isLocked 
                  ? 'border-gray-50 opacity-60' 
                  : 'border-thai-gray/5 hover:border-primary-yellow hover:shadow-xl hover:-translate-y-1'
              }`}
            >
              <div className={`w-16 h-16 md:w-20 md:h-20 rounded-3xl flex items-center justify-center text-4xl shadow-sm bg-primary-cream ${isLocked ? 'grayscale' : ''}`}>
                {isLocked ? <Lock className="w-8 h-8 text-gray-400" /> : lesson.icon}
              </div>
              
              <div className="ml-5 flex-1 text-left">
                <span className="text-[11px] font-black uppercase tracking-widest text-thai-gray/30">{lesson.category}</span>
                <h3 className="font-bold text-thai-gray text-lg md:text-xl leading-tight">{lesson.title}</h3>
                
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-1000 ${isLocked ? 'bg-gray-200' : 'bg-primary-yellow'}`}
                      style={{ width: `${lesson.progress}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-black text-thai-gray/50">{lesson.progress}%</span>
                </div>
              </div>

              {!isLocked && (
                <div className="w-10 h-10 rounded-full bg-primary-yellow/10 flex items-center justify-center group-hover:bg-primary-yellow transition-colors ml-4 shrink-0">
                  <ChevronRight className="w-5 h-5 text-thai-gray" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </motion.div>
  );
};

// --- Speech Recognition Types ---
interface SpeechRecognitionEvent extends Event {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
        confidence: number;
      };
    };
  };
}

interface SpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: any) => void;
  onend: () => void;
}

declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

// --- Components ---

const FeedbackOverlay = ({ status, text, score, onRetry }: { 
  status: 'perfect' | 'close' | 'retry'; 
  text: string; 
  score: number;
  onRetry: () => void;
}) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.9 }}
    className="absolute inset-0 z-50 flex items-center justify-center p-8 backdrop-blur-sm bg-primary-cream/40"
  >
    <div className="bg-white rounded-[40px] p-8 shadow-2xl border border-thai-gray/5 w-full max-w-[320px] text-center space-y-6">
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        {status === 'perfect' ? (
          <div className="space-y-4">
            <span className="text-6xl" role="img" aria-label="party">🥳</span>
            <h3 className="text-2xl font-bold text-thai-gray">Perfect!</h3>
          </div>
        ) : status === 'close' ? (
          <div className="space-y-4">
            <span className="text-6xl" role="img" aria-label="smile">😊</span>
            <h3 className="text-2xl font-bold text-thai-gray">Good Effort!</h3>
          </div>
        ) : (
          <div className="space-y-4">
            <span className="text-6xl" role="img" aria-label="refreshed">🥺</span>
            <h3 className="text-2xl font-bold text-thai-gray">Try Again?</h3>
          </div>
        )}
      </motion.div>

      <div className="space-y-2">
        <div className="text-4xl font-black text-primary-yellow">{score}%</div>
        <p className="text-gray-500 text-sm">{text}</p>
      </div>

      <button
        onClick={onRetry}
        className="w-full bg-thai-gray text-white font-bold py-4 rounded-2xl flex items-center justify-center space-x-2 active:scale-95 transition-transform"
      >
        <RefreshCw className="w-5 h-5" />
        <span>Continue</span>
      </button>
    </div>
  </motion.div>
);

const PhraseCard = ({ phrase, showRM, onAwardXP }: { phrase: Phrase; showRM: boolean; onAwardXP?: (amt: number) => void; key?: string }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [feedback, setFeedback] = useState<{ status: 'perfect' | 'close' | 'retry'; text: string; score: number } | null>(null);

  const playAudio = () => {
    setIsPlaying(true);
    const utterance = new SpeechSynthesisUtterance(phrase.thai);
    utterance.lang = 'th-TH';
    utterance.onend = () => setIsPlaying(false);
    window.speechSynthesis.speak(utterance);
  };

  const startRecording = () => {
    const SpeechRecognition = window.webkitSpeechRecognition || window.SpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'th-TH';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsRecording(true);
    recognition.onend = () => setIsRecording(false);
    recognition.onerror = () => setIsRecording(false);

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = event.results[0][0].transcript;
      const confidence = event.results[0][0].confidence;
      const score = Math.round(confidence * 100);
      
      let status: 'perfect' | 'close' | 'retry' = 'retry';
      let message = "I didn't quite catch that.";

      if (score > 90) {
        status = 'perfect';
        message = "Your Thai is amazing!";
        if (onAwardXP) onAwardXP(20);
      } else if (score > 60) {
        status = 'close';
        message = "Almost there! Keep it up.";
        if (onAwardXP) onAwardXP(10);
      } else {
        status = 'retry';
        message = "Let's try that one more time.";
      }

      setFeedback({ status, score, text: message });
    };

    recognition.start();
  };

  return (
    <div className="relative">
      <motion.div
        layout
        className="bg-white rounded-[28px] p-6 shadow-sm border border-thai-gray/5 group hover:border-primary-yellow hover:shadow-md transition-all active:scale-[0.98]"
      >
        <div className="flex justify-between items-start">
          <div className="space-y-4 flex-1 pr-4">
            <h3 className="text-2xl font-bold font-thai text-thai-gray break-words leading-relaxed">
              {phrase.thai}
            </h3>
            
            <AnimatePresence mode="popLayout">
              {showRM && (
                <motion.p 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="text-primary-peach font-semibold italic text-sm tracking-wide"
                >
                  {phrase.rm}
                </motion.p>
              )}
            </AnimatePresence>

            <p className="text-thai-gray/60 text-sm font-medium">
              {phrase.eng}
            </p>
          </div>

          <div className="flex flex-col space-y-2 shrink-0">
            <button 
              onClick={playAudio}
              disabled={isPlaying}
              className={`p-3 rounded-2xl transition-colors ${isPlaying ? 'bg-primary-yellow text-thai-gray' : 'bg-primary-cream text-thai-gray hover:bg-primary-yellow'}`}
            >
              <Volume2 className={`w-5 h-5 ${isPlaying ? 'animate-pulse' : ''}`} />
            </button>
            <button 
              onClick={startRecording}
              disabled={isRecording}
              className={`p-3 rounded-2xl transition-all ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-primary-cream text-thai-gray hover:bg-soft-mint hover:text-green-600'}`}
            >
              {isRecording ? (
                <motion.div
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                >
                  <Mic className="w-5 h-5" />
                </motion.div>
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {isRecording && (
          <div className="mt-4 flex justify-center space-x-1">
            {[...Array(5)].map((_, i) => (
              <motion.div
                key={i}
                animate={{ height: [10, 20, 10] }}
                transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.1 }}
                className="w-1 bg-red-400 rounded-full"
              />
            ))}
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {feedback && (
          <FeedbackOverlay 
            {...feedback} 
            onRetry={() => {
              if (feedback.status === 'perfect' || feedback.status === 'close') {
                // Award XP for good pronunciation
                const xpAmount = feedback.status === 'perfect' ? 20 : 10;
                // Since this is a nested component, we might need a better way to trigger XP, 
                // but let's assume successful voice match also counts toward progress.
                // We'll just close for now.
              }
              setFeedback(null);
            }} 
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const LessonDetailView = ({ lesson, onBack, showRM, onToggleRM, onAwardXP }: { 
  lesson: Lesson; 
  onBack: () => void; 
  showRM: boolean;
  onToggleRM: () => void;
  onAwardXP: (amt: number) => void;
  key?: string;
}) => {
  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="absolute inset-0 bg-primary-cream md:bg-white z-30 flex flex-col md:pt-12 md:px-8"
    >
      <div className="px-8 md:px-0 pb-6 flex justify-between items-center shrink-0 pt-20 md:pt-0 border-b border-thai-gray/5">
        <div className="flex items-center gap-5">
          <button 
            onClick={onBack}
            className="md:hidden p-2 rounded-xl bg-white border border-primary-peach"
          >
            <ChevronRight className="w-5 h-5 text-thai-gray rotate-180" />
          </button>
          
          <div className="hidden md:flex w-16 h-16 rounded-2xl bg-primary-cream items-center justify-center text-4xl shadow-sm border border-thai-gray/5">
            {lesson.icon}
          </div>
          
          <div>
            <h2 className="text-xl md:text-3xl font-extrabold text-thai-gray leading-tight">{lesson.title}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[10px] md:text-xs text-thai-gray/40 font-bold uppercase tracking-widest">{lesson.category}</span>
              <span className="w-1 h-1 rounded-full bg-thai-gray/20" />
              <span className="text-[10px] md:text-xs text-thai-gray/40 font-bold uppercase tracking-widest">{lesson.phrases.length} Phrases</span>
            </div>
          </div>
        </div>
        
        {/* Romanization Toggle */}
        <div className="flex items-center gap-3 bg-primary-cream/50 md:bg-gray-50 px-4 py-2 rounded-2xl border border-thai-gray/5">
          <span className="text-[10px] md:text-xs font-bold text-thai-gray/60 uppercase">Romanization</span>
          <button 
            onClick={onToggleRM}
            className={`w-10 md:w-12 h-5 md:h-6 rounded-full p-1 transition-colors relative ${showRM ? 'bg-primary-yellow' : 'bg-gray-300'}`}
          >
            <motion.div 
              layout
              className="w-3 h-3 md:w-4 md:h-4 bg-white rounded-full shadow-sm"
              animate={{ x: showRM ? 20 : 0 }}
            />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 md:px-0 py-8 scrollbar-hide max-w-4xl mx-auto w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
          {lesson.phrases.map((phrase) => (
            <PhraseCard key={phrase.id} phrase={phrase} showRM={showRM} onAwardXP={onAwardXP} />
          ))}
        </div>
      </div>
    </motion.div>
  );
};

const ProfileView = ({ userData }: { userData: UserData }) => {
  const achievements = [
    { id: '1', title: 'First Word', icon: '🐣', active: (userData.completedLessons?.length || 0) > 0 },
    { id: '2', title: '3-Day Streak', icon: '🔥', active: (userData.streak || 0) >= 3 },
    { id: '3', title: 'Quiz Master', icon: '🎓', active: (userData.xp || 0) > 500 },
  ];

  const hasAnyAchievements = achievements.some(a => a.active);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 overflow-y-auto px-6 md:px-12 space-y-10 pb-32 scrollbar-hide md:pt-10 max-w-4xl mx-auto w-full"
    >
      <div className="flex flex-col md:flex-row items-center md:items-start text-center md:text-left gap-8 pt-4">
        <div className="w-24 h-24 md:w-32 md:h-32 rounded-[32px] bg-primary-peach border-4 border-white shadow-xl flex items-center justify-center text-4xl overflow-hidden shrink-0">
          {userData.email?.[0]?.toUpperCase() || '👤'}
        </div>
        <div className="space-y-4 flex-1">
          <div>
            <h2 className="text-3xl md:text-5xl font-black text-thai-gray">{userData.email.split('@')[0]}</h2>
            <p className="text-sm md:text-lg text-thai-gray/50 font-bold uppercase tracking-widest mt-1">{userData.level}</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-[28px] border border-thai-gray/5 shadow-sm">
              <span className="text-2xl md:text-3xl font-black text-primary-yellow">{userData.xp}</span>
              <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-thai-gray/40 mt-1">Total XP</p>
            </div>
            <div className="bg-white p-5 rounded-[28px] border border-thai-gray/5 shadow-sm">
              <span className="text-2xl md:text-3xl font-black text-orange-500">{userData.streak}</span>
              <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-thai-gray/40 mt-1">Streak</p>
            </div>
            <div className="hidden md:block bg-white p-5 rounded-[28px] border border-thai-gray/5 shadow-sm">
              <span className="text-2xl md:text-3xl font-black text-soft-mint text-green-600">{(userData.completedLessons?.length || 0)}</span>
              <p className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-thai-gray/40 mt-1">Lessons</p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <h3 className="font-bold text-thai-gray text-xl md:text-2xl px-1">Accomplishments</h3>
        {!hasAnyAchievements ? (
          <div className="bg-white/50 rounded-[40px] p-12 border-2 border-dashed border-primary-peach/30 text-center space-y-4">
            <span className="text-5xl opacity-50 block">🎒</span>
            <p className="text-sm md:text-base text-thai-gray/40 font-bold">Your backpack is empty! Complete lessons to earn badges.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
            {achievements.map((ach) => (
              <div key={ach.id} className={`flex flex-col items-center gap-4 p-6 rounded-[32px] bg-white border-2 border-thai-gray/5 transition-all md:hover:scale-105 ${ach.active ? 'opacity-100 shadow-md' : 'opacity-20 grayscale'}`}>
                <span className="text-4xl">{ach.icon}</span>
                <span className="text-[10px] font-black uppercase text-center text-thai-gray/60 tracking-wider">{ach.title}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-8 md:hidden">
        <button 
          onClick={() => signOut(auth)}
          className="w-full bg-white border-2 border-red-50 text-red-500 font-bold py-5 rounded-3xl hover:bg-red-50 transition-all shadow-sm active:scale-95"
        >
          Sign Out
        </button>
      </div>
    </motion.div>
  );
};

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState<TabType>('home');
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [showRomanization, setShowRomanization] = useState(true);

  useEffect(() => {
    // ... same as before
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const docRef = doc(db, 'users', u.uid);
          const userSnap = await getDoc(docRef);
          if (userSnap.exists()) {
            setUserData(userSnap.data() as UserData);
          } else {
            setUserData(null);
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
          setUserData(null);
        }
      } else {
        setUserData(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleOnboardingComplete = async (data: Partial<UserData>) => {
    if (!user) return;
    
    const newUser: UserData = {
      uid: user.uid,
      email: user.email || '',
      goal: data.goal || 'Travel',
      level: data.level || 'Absolute Beginner',
      xp: 0,
      streak: 0
    };

    try {
      await setDoc(doc(db, 'users', user.uid), {
        ...newUser,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setUserData(newUser);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const handleLogout = () => signOut(auth);

  const awardXP = async (amount: number, lessonId?: string) => {
    if (!user || !userData) return;

    // Optimistic update
    const prevXP = userData.xp || 0;
    const newXP = prevXP + amount;
    
    let newCompleted = userData.completedLessons || [];
    if (lessonId && !newCompleted.includes(lessonId)) {
      newCompleted = [...newCompleted, lessonId];
    }

    // Streak logic
    let newStreak = userData.streak || 0;
    const now = new Date();
    const lastDate = userData.lastActivityDate?.toDate ? userData.lastActivityDate.toDate() : new Date(userData.lastActivityDate || 0);
    
    const isToday = now.toDateString() === lastDate.toDateString();
    const isYesterday = new Date(now.getTime() - 86400000).toDateString() === lastDate.toDateString();

    if (!isToday) {
      if (isYesterday || lastDate.getTime() === 0) {
        newStreak += 1;
      } else {
        newStreak = 1;
      }
    }

    const updatedData = {
      ...userData,
      xp: newXP,
      streak: newStreak,
      completedLessons: newCompleted,
      lastActivityDate: now, // Will be serverTimestamp in DB
    };

    setUserData(updatedData as any);

    try {
      await setDoc(doc(db, 'users', user.uid), {
        ...updatedData,
        lastActivityDate: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      console.error("Failed to sync progress:", error);
    }
  };

  const renderContent = () => {
    if (loading) {
      return (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex-1 flex flex-col items-center justify-center space-y-6 bg-primary-cream"
        >
          <Mascot mood="happy" bubble="Waking up Phrai..." />
          <div className="text-center space-y-2">
            <h3 className="font-bold text-thai-gray text-xl">Loading Thai Magic...</h3>
            <p className="text-thai-gray/40 text-sm">Pre-heating sticky rice and preparing lessons</p>
          </div>
          <div className="flex space-x-2 mt-4">
            {[0, 1, 2].map(i => (
              <motion.div
                key={i}
                animate={{ y: [0, -12, 0], scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.2 }}
                className="w-3.5 h-3.5 bg-primary-peach rounded-full shadow-sm"
              />
            ))}
          </div>
        </motion.div>
      );
    }

    if (!user) {
      return <LoginView key="login" />;
    }

    if (!userData) {
      return <OnboardingFlow key="onboarding" onComplete={handleOnboardingComplete} />;
    }

    if (selectedLesson) {
      return (
        <LessonDetailView 
          key="lesson-detail"
          lesson={selectedLesson} 
          onBack={() => {
            setSelectedLesson(null);
            // Award XP for viewing/completing if not already
            awardXP(50, selectedLesson.id);
          }}
          onAwardXP={(amt) => awardXP(amt)}
          showRM={showRomanization}
          onToggleRM={() => setShowRomanization(!showRomanization)}
        />
      );
    }

    switch (currentTab) {
      case 'home':
        return <HomeScreen key="home" userData={userData} onLessonSelect={setSelectedLesson} />;
      case 'lessons':
        return <LessonsListView key="lessons" onLessonSelect={setSelectedLesson} />;
      case 'practice':
        return <QuizView key="practice" onComplete={(xp) => {
          awardXP(xp);
          setCurrentTab('home');
        }} />;
      case 'profile':
        return <ProfileView key="profile" userData={userData} />;
      default:
        return <HomeScreen key="home" userData={userData} onLessonSelect={setSelectedLesson} />;
    }
  };

  return (
    <div id="main-layout" className="h-screen bg-primary-cream md:bg-gray-50 font-sans flex overflow-hidden">
      {user && userData && (
        <SideNav 
          activeTab={currentTab} 
          onTabChange={setCurrentTab} 
          streak={userData.streak}
          onLogout={handleLogout}
        />
      )}

      <div className="flex-1 flex flex-col relative h-full overflow-hidden w-screen md:w-auto">
        {user && userData && (
          <div className="md:hidden">
            <Header 
              streak={userData.streak} 
              onLogout={handleLogout} 
              onBack={selectedLesson ? () => setSelectedLesson(null) : undefined}
              title={selectedLesson ? selectedLesson.category : undefined}
            />
          </div>
        )}
        
        <main className="flex-1 overflow-hidden flex flex-col relative">
          <AnimatePresence mode="wait">
            {renderContent()}
          </AnimatePresence>
        </main>

        {user && userData && !selectedLesson && <BottomNav activeTab={currentTab} onTabChange={setCurrentTab} />}
      </div>
    </div>
  );
}



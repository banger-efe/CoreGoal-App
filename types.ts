export enum ActivityType {
  STUDY = 'Çalışma', // Renamed from Ders
  SPORT = 'Spor',
  SLEEP = 'Uyku'
}

export enum ActivityStatus {
  COMPLETED = 'Tamamlandı',
  GOAL = 'Hedef', // Future dates
  IN_PROGRESS = 'Sürüyor' // Live tracking
}

export interface UserProfile {
  id: string;
  name: string;
  birthDate: string; // YYYY-MM-DD
  gender: 'male' | 'female';
  height: number; // cm
  weight: number; // kg
  neck?: number; // cm
  waist?: number; // cm
  hip?: number; // cm
  
  // Profile specific settings
  customSubjects?: string[];
  customSports?: string[];
}

export interface ActivityLog {
  id: string;
  profileId: string;
  title: string; // Subject Name or Sport Name
  duration: number; // in seconds (for Sleep, it's seconds too)
  date: string; // YYYY-MM-DD
  type: ActivityType;
  status: ActivityStatus;
  
  // Sport Specifics
  distance?: number; // km
  steps?: number;
  caloriesBurned?: number;
  
  // Metadata
  notes?: string;
}

export interface ExerciseRecommendation {
  name: string;
  description: string;
  reps: string;
}

export const BODY_PARTS = [
  "Tüm Vücut (Full Body)",
  "Karın (Abs)",
  "Göğüs",
  "Sırt",
  "Bacaklar",
  "Omuzlar",
  "Kollar (Biceps/Triceps)"
];
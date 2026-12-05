import {
  CalendarDays,
  ClipboardList,
  Clock,
  FileText,
  LayoutGrid,
  Search,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

export type WorkerSection =
  'overview' | 'assignment' | 'attendance' | 'hourly' | 'daily' | 'jobs' | 'profile';

export const WORKER_SECTIONS: { id: WorkerSection; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'assignment', label: 'My Assignment', icon: ClipboardList },
  { id: 'attendance', label: 'Attendance', icon: CalendarDays },
  { id: 'hourly', label: 'Hourly Updates', icon: Clock },
  { id: 'daily', label: 'Daily Report', icon: FileText },
  { id: 'jobs', label: 'Find Work', icon: Search },
  { id: 'profile', label: 'My Profile', icon: UserRound },
];

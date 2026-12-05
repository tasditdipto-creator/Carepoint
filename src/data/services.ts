import type { LucideIcon } from 'lucide-react';
import {
  Accessibility,
  Activity,
  Baby,
  BedDouble,
  Brain,
  BookOpen,
  Clock,
  HandHeart,
  Headphones,
  HeartHandshake,
  HeartPulse,
  Moon,
  ShieldCheck,
  Smile,
  Stethoscope,
  Sun,
  Syringe,
  UserRound,
  Users,
} from 'lucide-react';
import type {
  CaregiverPreference,
  PatientCategory,
  PlanDuration,
  ShiftType,
  WorkerType,
} from '../types/care';

/**
 * Carepoint's services: the content of each service page and of the booking form.
 * Pages: /services/<slug>  ·  Booking form: /services/<slug>/book
 *
 * To add or change a care type, edit this file. Photos can be added later with `image`
 * (put files in public/images/services/ and use '/images/services/<file>').
 */

export interface CareTypeOption {
  /** Stored on the care request (careType). Keep ids stable once live. */
  id: string;
  name: string;
  /** Short line under the name on cards, e.g. "24/7 support". */
  short: string;
  icon: LucideIcon;
  image?: string;
  /** One sentence for the booking form / plan. */
  description: string;
  /** What the family gets with this care type (shown on the care plan). */
  includes: string[];
  workerType: WorkerType | 'either';
  shiftType: ShiftType;
  /** Show the "preferred time of day" question for this care type. */
  asksTimeOfDay: boolean;
}

export interface WhoOption {
  id: string;
  label: string;
}

export interface ServiceHighlight {
  icon: LucideIcon;
  title: string;
  text: string;
}

export interface CareService {
  slug: string;
  category: PatientCategory;
  /** Badge and page title, e.g. "Elder Care". */
  name: string;
  headline: string;
  intro: string;
  heroImage: string;
  heroAlt: string;
  whatYouGet: ServiceHighlight[];
  careTypesTitle: string;
  careTypes: CareTypeOption[];
  whoOptions: WhoOption[];
  /** Extra items every plan for this service includes. */
  planExtras: string[];
}

export const PLAN_DURATION_OPTIONS: { id: PlanDuration; label: string; hint: string }[] = [
  { id: 'few_hours', label: 'Few Hours', hint: 'One visit or a short stay' },
  { id: 'daily', label: 'Daily', hint: 'Day by day, as needed' },
  { id: 'weekly', label: 'Weekly', hint: 'A week or more' },
  { id: 'monthly', label: 'Monthly', hint: 'Ongoing, month by month' },
];

export const CAREGIVER_PREFERENCE_OPTIONS: { id: CaregiverPreference; label: string }[] = [
  { id: 'any', label: 'No preference' },
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
];

export const TIME_OF_DAY_OPTIONS = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'flexible', label: 'Flexible' },
] as const;
export type TimeOfDay = (typeof TIME_OF_DAY_OPTIONS)[number]['id'];

/** Included in every Carepoint plan (all true today: see the Family Monitor and admin checks). */
export const EVERY_PLAN_INCLUDES = [
  'A caregiver whose NID and documents are checked and approved by Carepoint',
  'Hourly updates and an end-of-day report in the Family Monitor',
  'Up to 6 family members can follow the updates, even from abroad',
  'Carepoint care team support if anything changes',
];

const COMMON_HIGHLIGHTS: ServiceHighlight[] = [
  {
    icon: ShieldCheck,
    title: 'Verified Caregivers',
    text: 'NID and documents checked by Carepoint',
  },
  {
    icon: HeartHandshake,
    title: 'Personalized Support',
    text: 'Care planned around your needs',
  },
  {
    icon: Clock,
    title: 'Hourly Updates',
    text: "Know what's happening, every hour",
  },
  {
    icon: Headphones,
    title: 'Dedicated Support',
    text: 'Our care team is here to help',
  },
];

export const CARE_SERVICES: CareService[] = [
  {
    slug: 'elder-care',
    category: 'elder_parent',
    name: 'Elder Care',
    headline: 'Compassionate care for your loved ones',
    intro:
      'Trusted caregivers to support your parents and elderly family members at home: daily help, medicine on time and good company.',
    heroImage: '/src/assets/images/service_elder_care_1796162047226.jpg',
    heroAlt: 'A Carepoint caregiver helping an elderly woman at home',
    whatYouGet: COMMON_HIGHLIGHTS,
    careTypesTitle: 'Our Elder Care Services',
    whoOptions: [
      { id: 'parent', label: 'My Parent' },
      { id: 'grandparent', label: 'My Grandparent' },
      { id: 'relative', label: 'My Relative' },
      { id: 'someone_else', label: 'Someone Else' },
    ],
    careTypes: [
      {
        id: 'elder_full_time',
        name: 'Full-time Caregiver',
        short: '24/7 support',
        icon: HandHeart,
        description: 'A live-in caregiver who stays with your loved one day and night.',
        includes: [
          'Bathing, dressing and personal hygiene',
          'Meals and feeding help, following any diet plan',
          'Medicine reminders at the right times',
          'Help with walking, sitting up and moving safely',
          'Company and support through the night',
        ],
        workerType: 'caregiver',
        shiftType: '24h_live_in',
        asksTimeOfDay: false,
      },
      {
        id: 'elder_part_time',
        name: 'Part-time Caregiver',
        short: 'Few hours a day',
        icon: Sun,
        description: 'A caregiver for the part of the day when help is needed most.',
        includes: [
          'Help with the daily routine (washing, dressing, meals)',
          'Medicine reminders during the visit',
          'Light exercise or a short walk',
          'Keeping the room clean and safe',
        ],
        workerType: 'caregiver',
        shiftType: '8h_day',
        asksTimeOfDay: true,
      },
      {
        id: 'elder_companion',
        name: 'Companion Care',
        short: 'Daily assistance',
        icon: Smile,
        description: 'Friendly company and everyday help so your loved one never feels alone.',
        includes: [
          'Conversation, reading and favourite activities',
          'Walks and outings, including doctor visits',
          'Help with shopping and small errands',
          'Gentle reminders for meals and medicine',
        ],
        workerType: 'caregiver',
        shiftType: '8h_day',
        asksTimeOfDay: true,
      },
      {
        id: 'elder_overnight',
        name: 'Overnight Care',
        short: 'Night support',
        icon: Moon,
        description: 'Someone awake and ready to help through the night.',
        includes: [
          'Help getting to the toilet safely at night',
          'Turning in bed and comfort care',
          'Watching breathing and sleep, noting anything unusual',
          'Calling family and Carepoint quickly if needed',
        ],
        workerType: 'caregiver',
        shiftType: '12h_night',
        asksTimeOfDay: false,
      },
    ],
    planExtras: ['Blood pressure and sugar checks noted in the hourly updates when needed'],
  },
  {
    slug: 'child-care',
    category: 'child_infant',
    name: 'Child & Infant Care',
    headline: 'Safe, loving care for your little ones',
    intro:
      'Trained caregivers for newborns, babies and young children: feeding, sleep routines, play and learning, while you work or rest.',
    heroImage: '/src/assets/images/service_child_care_1796162048242.jpg',
    heroAlt: 'A Carepoint caregiver caring for a young child',
    whatYouGet: COMMON_HIGHLIGHTS,
    careTypesTitle: 'Our Child Care Services',
    whoOptions: [
      { id: 'my_child', label: 'My Child' },
      { id: 'my_baby', label: 'My Newborn' },
      { id: 'relative_child', label: "A Relative's Child" },
      { id: 'someone_else', label: 'Someone Else' },
    ],
    careTypes: [
      {
        id: 'child_newborn',
        name: 'Newborn & Infant Care',
        short: '0–12 months',
        icon: Baby,
        description: 'A trained caregiver for feeding, bathing and sleep routines for your baby.',
        includes: [
          'Feeding help (bottle preparation and burping)',
          'Gentle bathing, nappy changes and hygiene',
          'Settling the baby and keeping a sleep routine',
          'Notes on feeds, sleep and nappies in the hourly updates',
        ],
        workerType: 'caregiver',
        shiftType: '12h_day',
        asksTimeOfDay: false,
      },
      {
        id: 'child_nanny',
        name: 'Full-day Nanny',
        short: 'Day care at home',
        icon: Users,
        description: 'A caring nanny for the whole day at home.',
        includes: [
          'Meals and snacks on time',
          'Play, reading and early learning activities',
          'Nap routine and hygiene',
          'Safe supervision at all times',
        ],
        workerType: 'caregiver',
        shiftType: '12h_day',
        asksTimeOfDay: false,
      },
      {
        id: 'child_after_school',
        name: 'After-school Care',
        short: 'Few hours a day',
        icon: BookOpen,
        description: 'Care after school until you are home.',
        includes: [
          'Snacks and a calm routine after school',
          'Homework time and reading',
          'Play and screen-time rules you set',
        ],
        workerType: 'caregiver',
        shiftType: '8h_day',
        asksTimeOfDay: true,
      },
      {
        id: 'child_overnight',
        name: 'Overnight Baby Care',
        short: 'Night support',
        icon: Moon,
        description: 'Night-time help with feeds and settling so parents can sleep.',
        includes: [
          'Night feeds and burping',
          'Settling and soothing the baby',
          'Nappy changes through the night',
          'Notes on the night for parents in the morning',
        ],
        workerType: 'caregiver',
        shiftType: '12h_night',
        asksTimeOfDay: false,
      },
    ],
    planExtras: [],
  },
  {
    slug: 'home-nursing',
    category: 'post_surgery',
    name: 'Home Nursing',
    headline: 'Hospital-level nursing care at home',
    intro:
      'BNMC-registered nurses for recovery after surgery, wound care, injections and long-term illness, with doctor instructions followed carefully.',
    heroImage: '/src/assets/images/service_nursing_home_1796162047658.jpg',
    heroAlt: 'A Carepoint nurse caring for a patient at home',
    whatYouGet: [
      {
        icon: Stethoscope,
        title: 'Registered Nurses',
        text: 'BNMC-registered and checked by Carepoint',
      },
      COMMON_HIGHLIGHTS[1],
      {
        icon: HeartPulse,
        title: 'Vitals Every Hour',
        text: 'BP, pulse, SpO2 and temperature logged',
      },
      COMMON_HIGHLIGHTS[3],
    ],
    careTypesTitle: 'Our Home Nursing Services',
    whoOptions: [
      { id: 'parent', label: 'My Parent' },
      { id: 'myself', label: 'Myself' },
      { id: 'spouse', label: 'My Spouse' },
      { id: 'someone_else', label: 'Someone Else' },
    ],
    careTypes: [
      {
        id: 'nursing_post_surgery',
        name: 'Post-surgery Recovery',
        short: 'After hospital discharge',
        icon: Activity,
        description: 'A registered nurse to support recovery at home after surgery.',
        includes: [
          'Wound checks and dressing as the doctor instructed',
          "Medicines on time, as prescribed",
          'Vitals checked and logged (BP, pulse, SpO2, temperature)',
          'Safe help getting up and moving',
          'Doctor contacted quickly if warning signs appear',
        ],
        workerType: 'nurse',
        shiftType: '12h_day',
        asksTimeOfDay: false,
      },
      {
        id: 'nursing_wound_injection',
        name: 'Wound, IV & Injection Care',
        short: 'Skilled nursing tasks',
        icon: Syringe,
        description: 'Dressings, injections and IV care, only with a valid prescription.',
        includes: [
          'Wound dressing and cleaning',
          'Injections and IV/cannula care with a prescription',
          'Catheter and feeding-tube care when prescribed',
          'Notes for your doctor after each visit',
        ],
        workerType: 'nurse',
        shiftType: '8h_day',
        asksTimeOfDay: true,
      },
      {
        id: 'nursing_bedridden',
        name: 'Bedridden Patient Care',
        short: '24/7 nursing',
        icon: BedDouble,
        description: 'Round-the-clock nursing for patients who cannot leave bed.',
        includes: [
          'Turning and positioning to prevent bedsores',
          'Feeding, hygiene and catheter care',
          'Vitals checked and logged every hour',
          'Medicines on time and doctor updates',
        ],
        workerType: 'nurse',
        shiftType: '24h_live_in',
        asksTimeOfDay: false,
      },
      {
        id: 'nursing_long_term',
        name: 'Long-term Illness Care',
        short: 'Diabetes, BP, kidney & more',
        icon: HeartPulse,
        description: 'Daily nursing support for chronic conditions.',
        includes: [
          'Sugar and BP checks, logged every day',
          'Medicine and insulin schedule followed',
          'Diet as the doctor advised',
          'Early warning to family and doctor if readings change',
        ],
        workerType: 'nurse',
        shiftType: '12h_day',
        asksTimeOfDay: false,
      },
    ],
    planExtras: ['A BNMC-registered nurse for every nursing plan'],
  },
  {
    slug: 'special-needs-care',
    category: 'special_needs',
    name: 'Special Needs & Stroke Care',
    headline: 'Patient, one-to-one support every day',
    intro:
      'Structured home support for stroke recovery, dementia and disability, following the plan from the doctor or therapist, with hourly family updates.',
    heroImage: '/src/assets/images/hero_dhaka_caregiver_1796162047139.jpg',
    heroAlt: 'A Carepoint caregiver supporting a patient at home',
    whatYouGet: COMMON_HIGHLIGHTS,
    careTypesTitle: 'Our Special Needs Services',
    whoOptions: [
      { id: 'parent', label: 'My Parent' },
      { id: 'my_child', label: 'My Child' },
      { id: 'relative', label: 'My Relative' },
      { id: 'someone_else', label: 'Someone Else' },
    ],
    careTypes: [
      {
        id: 'special_stroke',
        name: 'Stroke Recovery Care',
        short: 'Rehab at home',
        icon: Activity,
        description: "Daily support to follow the physiotherapist's exercise plan at home.",
        includes: [
          "Exercises from the therapist's plan, every day",
          'Safe help with walking, sitting and transfers',
          'Speech and swallowing practice as advised',
          'Progress noted in the daily report',
        ],
        workerType: 'either',
        shiftType: '12h_day',
        asksTimeOfDay: false,
      },
      {
        id: 'special_dementia',
        name: 'Dementia & Memory Care',
        short: 'Calm, safe routine',
        icon: Brain,
        description: 'Patient support that keeps a calm routine and a safe home.',
        includes: [
          'A steady daily routine',
          'Watching for wandering and keeping the home safe',
          'Gentle reminders for meals and medicine',
          'Calm support during confusion or restlessness',
        ],
        workerType: 'caregiver',
        shiftType: '12h_day',
        asksTimeOfDay: false,
      },
      {
        id: 'special_disability',
        name: 'Disability Support',
        short: 'Daily living help',
        icon: Accessibility,
        description: 'Help with daily living and mobility, with respect and dignity.',
        includes: [
          'Help with washing, dressing and meals',
          'Using wheelchairs and mobility aids safely',
          'Therapy routine practice at home',
          'Outings and appointments',
        ],
        workerType: 'either',
        shiftType: '8h_day',
        asksTimeOfDay: true,
      },
      {
        id: 'special_child_support',
        name: 'Special Needs Child Support',
        short: 'Autism & development',
        icon: UserRound,
        description: 'Structured one-to-one support for children with special needs.',
        includes: [
          'A clear, predictable daily routine',
          "Home practice of the therapist's activities",
          'Help with meals, hygiene and play',
          'Notes for parents and therapists',
        ],
        workerType: 'caregiver',
        shiftType: '8h_day',
        asksTimeOfDay: true,
      },
    ],
    planExtras: [],
  },
];

export function getServiceBySlug(slug: string | undefined): CareService | undefined {
  return CARE_SERVICES.find((s) => s.slug === slug);
}

export function getServiceByCategory(category: PatientCategory): CareService | undefined {
  return CARE_SERVICES.find((s) => s.category === category);
}

/** Looks up a care type by id across all services (for showing saved requests). */
export function findCareType(id: string): { service: CareService; careType: CareTypeOption } | undefined {
  for (const service of CARE_SERVICES) {
    const careType = service.careTypes.find((c) => c.id === id);
    if (careType) return { service, careType };
  }
  return undefined;
}


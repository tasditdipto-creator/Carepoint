import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Compass,
  Cpu,
  FileText,
  Heart,
  HeartPulse,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import {
  BANGLADESH_AREAS,
  PATIENT_CATEGORY_LABELS,
  PatientCategory,
  PanelId,
  SHIFT_TYPE_LABELS,
  ShiftType,
  WorkerApplication,
  WorkerProfile,
  WorkerType,
  CareRequest,
  REQUEST_STATUS_LABELS,
} from '../types/care';
import {
  cancelCareRequest,
  chooseWorkerForRequest,
  createCareRequest,
  subscribeMyCareRequests,
  subscribeRequestApplicationsForClient,
  subscribeVerifiedWorkers,
} from '../services/careService';
import { formatRequestPrice, RequestPlanDetails } from './RequestPlanDetails';
import { Link } from 'react-router';
import { getServiceByCategory } from '../data/services';
import { ResilientImage } from './ResilientImage';

interface GeneralPanelProps {
  user: User | null;
  onSignIn: () => void;
  onSwitchPanel: (panel: PanelId) => void;
}

const SERVICE_CARDS: {
  id: PatientCategory;
  index: string;
  title: string;
  subtitle: string;
  needScope: string;
  workerType: WorkerType | 'either';
  image?: string;
}[] = [
  {
    id: 'elder_parent',
    index: '01.',
    title: 'Elder & Parent Care',
    subtitle:
      'Dedicated caregivers for aging parents at home—daily mobility assistance, bathing, diabetic meal prep, blood pressure monitoring, and companionship.',
    needScope: 'Trained Caregiver · Mobility, Meals & BP',
    workerType: 'caregiver',
    image: '/src/assets/images/service_elder_care_1796162047226.jpg',
  },
  {
    id: 'child_infant',
    index: '02.',
    title: 'Child & Infant Care',
    subtitle:
      'Vetted pediatric caregivers and trained nannies for newborn feeding routines, toddler supervision, hygiene, and early learning support.',
    needScope: 'Pediatric Caregiver · Feeding & Safety',
    workerType: 'caregiver',
    image: '/src/assets/images/service_child_care_1796162048242.jpg',
  },
  {
    id: 'post_surgery',
    index: '03.',
    title: 'Post-Surgery & Home Nursing',
    subtitle:
      'Registered nurses for hospital-to-home recovery, wound dressing, IV/catheter care, nebulization, SpO2 tracking, and physician coordination.',
    needScope: 'BNMC Reg. Nurse · Wound, IV & SpO2',
    workerType: 'nurse',
    image: '/src/assets/images/service_nursing_home_1796162047658.jpg',
  },
  {
    id: 'special_needs',
    index: '04.',
    title: 'Special Needs & Stroke Rehabilitation',
    subtitle:
      'Structured one-on-one home support for stroke recovery, dementia, and long-term physiotherapy adherence with hourly family reporting.',
    needScope: 'Nurse or Caregiver · Rehab & Supervision',
    workerType: 'either',
  },
];

const CARE_NEEDS_GUIDE: Record<
  PatientCategory,
  {
    specialistNeeded: string;
    hourlyFocus: string;
    homeItems: string[];
    requestSummary: string;
  }
> = {
  elder_parent: {
    specialistNeeded: 'Trained Elder Caregiver',
    hourlyFocus: 'BP, pulse, blood sugar & meal logs',
    homeItems: [
      'Digital BP cuff & thermometer',
      'Daily prescription pill organizer',
      'Glucometer strips (if diabetic)',
    ],
    requestSummary:
      'Elder parent home care: daily mobility assistance, bathing, blood pressure & medication timing, diabetic meal prep, and hourly Family Panel updates.',
  },
  child_infant: {
    specialistNeeded: 'Pediatric Caregiver / Nanny',
    hourlyFocus: 'Feeding times, sleep & temp tracking',
    homeItems: [
      'Sterilized feeding bottles & formula plan',
      'Digital baby thermometer',
      'Emergency parent & pediatrician numbers',
    ],
    requestSummary:
      'Child & infant care support: feeding routine, sterilized bottle prep, hygiene, nap supervision, and hourly Family Panel updates.',
  },
  post_surgery: {
    specialistNeeded: 'BNMC Registered Nurse',
    hourlyFocus: 'SpO2, fever, wound & IV checks',
    homeItems: [
      'Hospital discharge summary & Rx sheet',
      'Fingertip pulse oximeter (SpO2)',
      'Prescribed sterile dressing & IV supplies',
    ],
    requestSummary:
      'Post-surgery home nursing: sterile wound dressing, IV/catheter care, SpO2 & temperature monitoring, and attending physician coordination.',
  },
  special_needs: {
    specialistNeeded: 'Nurse or Senior Caregiver',
    hourlyFocus: 'Posture turning, safety & vital checks',
    homeItems: [
      'Physiotherapy exercise schedule',
      'BP monitor & fingertip pulse oximeter',
      'Mobility aid / bed-safety setup',
    ],
    requestSummary:
      'Special needs & stroke rehab care: 2-hourly positioning, guided physiotherapy support, vital sign tracking, and hourly Family Panel logs.',
  },
};

const REPORT_PREVIEW_SLOTS = [
  {
    id: 'morning',
    tabLabel: '08:00 AM Check',
    time: '08:00 AM',
    type: 'hourly' as const,
    bp: '122/78 mmHg',
    pulse: '74 bpm',
    temp: '98.2 °F',
    spo2: '98%',
    sugar: '6.1 mmol/L',
    medication: 'Losartan 50mg + Metformin 500mg given after breakfast',
    meal: 'Oats porridge, 1 boiled egg, 250ml water',
    notes: 'Alert and cheerful. Assisted with morning walk across living room for 12 minutes.',
  },
  {
    id: 'midday',
    tabLabel: '01:00 PM Midday',
    time: '01:00 PM',
    type: 'hourly' as const,
    bp: '118/76 mmHg',
    pulse: '76 bpm',
    temp: '98.4 °F',
    spo2: '99%',
    sugar: '7.0 mmol/L',
    medication: 'Vitamin D3 + Calcium tablet administered',
    meal: 'Soft rice, fish curry, dal, 300ml water',
    notes: 'Completed lunch well. Resting comfortably; mild joint stiffness relieved with warm compress.',
  },
  {
    id: 'evening',
    tabLabel: '07:00 PM Evening',
    time: '07:00 PM',
    type: 'hourly' as const,
    bp: '124/80 mmHg',
    pulse: '72 bpm',
    temp: '98.3 °F',
    spo2: '98%',
    sugar: '6.5 mmol/L',
    medication: 'Evening blood pressure dose administered on schedule',
    meal: 'Vegetable soup and light bread, 250ml water',
    notes: 'Video call completed with daughter in London. Breathing clear and steady.',
  },
  {
    id: 'eod',
    tabLabel: 'End-of-Day Summary',
    time: '09:30 PM',
    type: 'daily' as const,
    condition: 'Stable',
    summary:
      'Overall vitals remained within normal range all day. Blood pressure averaged 121/78 mmHg with 98% oxygen saturation. Appetite and afternoon rest were strong.',
    medications: '100% of morning, midday, and evening prescriptions completed on time.',
    sleepAppetite: '2-hour afternoon nap; 3 balanced meals and 1.4L total fluid intake.',
    nextShift: 'Check fasting blood sugar at 7:00 AM before breakfast.',
  },
];

const CARE_MATCH_PRESETS: {
  id: string;
  title: string;
  category: PatientCategory;
  workerType: WorkerType | 'either';
  shift: ShiftType;
  cadence: string;
  keywords: string[];
  checklist: string[];
  prefillNeeds: string;
}[] = [
  {
    id: 'stroke',
    title: 'Post-Stroke Mobility & Physio',
    category: 'special_needs',
    workerType: 'nurse',
    shift: '12h_day',
    cadence: 'Every 60 min BP, SpO2 & positioning log',
    keywords: ['stroke', 'physio', 'rehab', 'mobility', 'geriatric', 'neuro'],
    checklist: [
      '2-hourly posture turning & bed-sore check',
      'Blood pressure & pulse check before physiotherapy',
      'Swallowing support & aspiration precaution',
    ],
    prefillNeeds:
      'Post-stroke home recovery support: assisted mobility, BP/SpO2 hourly checks, guided physiotherapy adherence, and medication schedule.',
  },
  {
    id: 'diabetes',
    title: 'Diabetes, BP & Insulin Care',
    category: 'elder_parent',
    workerType: 'nurse',
    shift: '12h_day',
    cadence: 'Pre-meal glucometer + hourly comfort check',
    keywords: ['diabet', 'insulin', 'geriatric', 'elder', 'sugar', 'bp'],
    checklist: [
      'Fasting & post-meal glucometer logging (mmol/L)',
      'Timed insulin or oral hypoglycemic administration',
      'Low-GI meal & hydration tracking',
    ],
    prefillNeeds:
      'Elderly parent diabetes & blood pressure supervision: fasting/post-meal sugar checks, insulin timing, balanced diabetic meals, and hourly updates.',
  },
  {
    id: 'dementia',
    title: 'Dementia & Memory Supervision',
    category: 'elder_parent',
    workerType: 'caregiver',
    shift: '24h_live_in',
    cadence: 'Continuous supervision + hourly mood & meal log',
    keywords: ['dementia', 'alzheimer', 'elder', 'memory', 'companion', 'senior'],
    checklist: [
      'Calm wandering prevention & night safety checks',
      'Gentle hygiene, dressing, and meal prompting',
      'Daily family video check-in coordination',
    ],
    prefillNeeds:
      '24-hour compassionate dementia supervision for aging parent: calm daily routine, wandering prevention, meal/hydration prompting, and hourly family logs.',
  },
  {
    id: 'infant',
    title: 'Newborn & Infant Care Routine',
    category: 'child_infant',
    workerType: 'caregiver',
    shift: '8h_day',
    cadence: 'Hourly feeding, nap & temperature log',
    keywords: ['child', 'infant', 'newborn', 'pediatric', 'nanny', 'baby'],
    checklist: [
      'Sterilized bottle prep & feeding schedule log',
      'Sleep duration, diaper & temperature tracking',
      'Safe tummy-time & age-appropriate play',
    ],
    prefillNeeds:
      'Dedicated infant and child care routine: feeding schedule, sterilized bottle prep, nap logging, hygiene, and daytime supervision.',
  },
  {
    id: 'postop',
    title: 'Post-Surgery Wound & IV Care',
    category: 'post_surgery',
    workerType: 'nurse',
    shift: '12h_day',
    cadence: 'Hourly vitals + sterile dressing observation',
    keywords: ['post', 'surgery', 'wound', 'iv', 'catheter', 'icu', 'nursing'],
    checklist: [
      'Sterile wound dressing & infection sign checks',
      'SpO2, temperature & pain score monitoring',
      'Hospital discharge prescription & doctor escalation',
    ],
    prefillNeeds:
      'Hospital-to-home post-surgery nursing: sterile wound dressing, IV/medication adherence, fever/SpO2 hourly checks, and physician coordination.',
  },
  {
    id: 'livein',
    title: '24-Hour Live-In Parent Care',
    category: 'elder_parent',
    workerType: 'either',
    shift: '24h_live_in',
    cadence: 'Day & night vitals + end-of-day wrap-up',
    keywords: ['elder', 'parent', 'live', '24', 'geriatric', 'home'],
    checklist: [
      'Morning walk, bathing, and medication adherence',
      'Overnight washroom assistance & safety',
      'Signed 9:30 PM clinical wrap-up for family abroad',
    ],
    prefillNeeds:
      'Full 24-hour live-in care for elderly parents: daytime companionship, prescribed medicines, night washroom support, and hourly Family Panel reports.',
  },
];

const HOME_FAQS = [
  {
    q: 'How are nurses and caregivers verified before visiting our home?',
    a: 'Every applicant submits their Bangladesh NID reference, residential address, mobile number, and BNMC nursing license or caregiving certificate. Our agency Super Admin reviews and approves each profile before it appears to clients or can apply to requests.',
  },
  {
    q: 'Can family members living abroad monitor parents in Dhaka or Chattogram?',
    a: 'Yes. When submitting a care request or managing an active care case, you can authorize up to 6 verified family email addresses. Relatives in the UK, USA, Middle East, or elsewhere can sign in to the Family Monitor panel for live hourly updates.',
  },
  {
    q: 'What is the difference between a Registered Nurse and a Trained Caregiver?',
    a: 'Registered Nurses (BNMC-certified) handle clinical tasks such as post-surgery wound dressing, IV/catheter care, nebulization, and vital escalation. Trained Caregivers specialize in elder mobility, bathing, feeding, companionship, and infant/child daily routines.',
  },
  {
    q: 'How does worker selection from client choices work?',
    a: 'After you post your support needs, zone, shift schedule, and daily BDT budget, verified nurses and caregivers in that area review the non-PII requirement summary and submit applications. You choose the one you prefer (or ask Carepoint to choose), and Carepoint\'s care team confirms before the care starts.',
  },
  {
    q: 'Are our home address and phone number visible to everyone?',
    a: 'No. Street addresses, phone numbers, and NID references are stored separately and are visible only to you, Carepoint\'s care team, and the nurse or caregiver assigned to your active case. Family members you invite can follow care updates but cannot see your address or phone number.',
  },
];

export const GeneralPanel: React.FC<GeneralPanelProps> = ({
  user,
  onSignIn,
  onSwitchPanel,
}) => {
  const formSectionRef = useRef<HTMLElement | null>(null);
  const aiDoctorSectionRef = useRef<HTMLElement | null>(null);

  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [workersLoading, setWorkersLoading] = useState(true);
  const [workerFilter, setWorkerFilter] = useState<'all' | WorkerType>('all');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [myRequests, setMyRequests] = useState<CareRequest[]>([]);
  const [applicationsByReq, setApplicationsByReq] = useState<Record<string, WorkerApplication[]>>({});
  const [patientNameMap, setPatientNameMap] = useState<Record<string, string>>({});
  const [doctorContactMap, setDoctorContactMap] = useState<Record<string, string>>({});

  // Care Request Builder state
  const [clientFirstName, setClientFirstName] = useState('');
  const [patientCategory, setPatientCategory] = useState<PatientCategory>('elder_parent');
  const [patientAgeLabel, setPatientAgeLabel] = useState('');
  const [requiredWorkerType, setRequiredWorkerType] = useState<WorkerType | 'either'>('either');
  const [cityArea, setCityArea] = useState<string>(BANGLADESH_AREAS[0]);
  const [shiftType, setShiftType] = useState<ShiftType>('12h_day');
  const [budgetBdt, setBudgetBdt] = useState<number>(1500);
  const [careNeeds, setCareNeeds] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [familyEmailsInput, setFamilyEmailsInput] = useState('');
  const [preferredWorkerId, setPreferredWorkerId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedRequestId, setSubmittedRequestId] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Interactive BDT Care Cost Estimator state
  const [estCategory, setEstCategory] = useState<PatientCategory>('elder_parent');
  const [estWorkerType, setEstWorkerType] = useState<WorkerType>('caregiver');
  const [estShift, setEstShift] = useState<ShiftType>('12h_day');
  const [estDays, setEstDays] = useState<7 | 15 | 30>(15);

  // Interactive Family Report Preview state
  const [previewSlotId, setPreviewSlotId] = useState<string>('morning');

  // Smart Care Matcher state
  const [selectedMatchId, setSelectedMatchId] = useState<string>('stroke');

  // Top Instant Care Finder state & Hero Dock tabs
  const [heroDockTab, setHeroDockTab] = useState<'telemetry' | 'needs' | 'network'>('telemetry');
  const [quickCat, setQuickCat] = useState<PatientCategory>('elder_parent');
  const [quickArea, setQuickArea] = useState<string>('all');
  const [quickShift, setQuickShift] = useState<ShiftType>('12h_day');

  // Bangladesh Zone Explorer state
  const [selectedZone, setSelectedZone] = useState<string>(BANGLADESH_AREAS[0]);
  const servicesSectionRef = useRef<HTMLElement | null>(null);
  const whyUsSectionRef = useRef<HTMLElement | null>(null);
  const matcherSectionRef = useRef<HTMLElement | null>(null);
  const estimatorSectionRef = useRef<HTMLElement | null>(null);
  const directorySectionRef = useRef<HTMLElement | null>(null);
  const faqSectionRef = useRef<HTMLElement | null>(null);

  // Interactive FAQ state
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const activeNeedGuide = useMemo(() => CARE_NEEDS_GUIDE[estCategory], [estCategory]);

  const activePreviewSlot = useMemo(
    () => REPORT_PREVIEW_SLOTS.find((s) => s.id === previewSlotId) ?? REPORT_PREVIEW_SLOTS[0],
    [previewSlotId]
  );

  useEffect(() => {
    if (user?.displayName && !clientFirstName) {
      setClientFirstName(user.displayName.split(' ')[0] || user.displayName);
    }
  }, [user, clientFirstName]);

  useEffect(() => {
    const unsub = subscribeVerifiedWorkers((items) => {
      setWorkers(items);
      setWorkersLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setMyRequests([]);
      setApplicationsByReq({});
      return;
    }
    const unsub = subscribeMyCareRequests(user.uid, (reqs) => {
      setMyRequests(reqs);
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user || myRequests.length === 0) return;
    const unsubs = myRequests
      .filter((r) => r.status === 'open' || r.status === 'pending_approval')
      .map((req) =>
        subscribeRequestApplicationsForClient(req.id, user.uid, (apps) => {
          setApplicationsByReq((prev) => ({ ...prev, [req.id]: apps }));
        })
      );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, myRequests]);

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (workerFilter !== 'all' && w.workerType !== workerFilter) return false;
      if (areaFilter !== 'all' && !w.serviceAreas.includes(areaFilter)) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${w.fullName} ${w.specialty} ${w.serviceAreas.join(' ')} ${w.bio}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workers, workerFilter, areaFilter, searchTerm]);

  const selectedWorkerObj = useMemo(
    () => workers.find((w) => w.uid === preferredWorkerId) || null,
    [workers, preferredWorkerId]
  );

  const activeMatchPreset = useMemo(
    () => CARE_MATCH_PRESETS.find((p) => p.id === selectedMatchId) ?? CARE_MATCH_PRESETS[0],
    [selectedMatchId]
  );

  const matchedPresetWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (activeMatchPreset.workerType !== 'either' && w.workerType !== activeMatchPreset.workerType) {
        return false;
      }
      const text = `${w.specialty} ${w.bio}`.toLowerCase();
      return activeMatchPreset.keywords.some((kw) => text.includes(kw));
    });
  }, [workers, activeMatchPreset]);

  const zoneStats = useMemo(() => {
    return BANGLADESH_AREAS.map((area) => {
      const localWorkers = workers.filter((w) => w.serviceAreas.includes(area));
      const nurses = localWorkers.filter((w) => w.workerType === 'nurse').length;
      const caregivers = localWorkers.filter((w) => w.workerType === 'caregiver').length;
      return {
        area,
        total: localWorkers.length,
        nurses,
        caregivers,
        workers: localWorkers,
      };
    });
  }, [workers]);

  const activeZoneStat = useMemo(
    () => zoneStats.find((z) => z.area === selectedZone) ?? zoneStats[0],
    [zoneStats, selectedZone]
  );

  const quickFinderStats = useMemo(() => {
    const needNurse = quickCat === 'post_surgery';
    const matchingStaff = workers.filter((w) => {
      if (needNurse && w.workerType !== 'nurse') return false;
      if (quickArea !== 'all' && !w.serviceAreas.includes(quickArea)) return false;
      if (!w.shiftTypes.includes(quickShift)) return false;
      return true;
    });
    const guide = CARE_NEEDS_GUIDE[quickCat];
    return {
      count: matchingStaff.length,
      guide,
      recommendedTier: needNurse ? ('nurse' as const) : ('either' as const),
    };
  }, [workers, quickCat, quickArea, quickShift]);

  const nurseCount = useMemo(
    () => workers.filter((w) => w.workerType === 'nurse').length,
    [workers]
  );
  const caregiverCount = useMemo(
    () => workers.filter((w) => w.workerType === 'caregiver').length,
    [workers]
  );

  const jumpToRequestForm = (category?: PatientCategory, workerType?: WorkerType | 'either', workerId?: string) => {
    if (category) setPatientCategory(category);
    if (workerType) setRequiredWorkerType(workerType);
    if (workerId !== undefined) setPreferredWorkerId(workerId);
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmittedRequestId('');

    if (!user) {
      onSignIn();
      return;
    }

    if (patientAgeLabel.trim().length < 1 || careNeeds.trim().length < 5) {
      setFormError('Please describe patient age and specific support requirements (at least 5 characters).');
      return;
    }
    if (contactPhone.trim().length < 6 || streetAddress.trim().length < 4) {
      setFormError('Please provide a valid Bangladesh contact phone and residential address.');
      return;
    }

    const familyEmails = familyEmailsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (user.email && !familyEmails.includes(user.email)) {
      familyEmails.unshift(user.email);
    }

    setSubmitting(true);
    try {
      const id = await createCareRequest({
        clientUid: user.uid,
        clientFirstName: clientFirstName || user.displayName || 'Client',
        patientCategory,
        patientAgeLabel,
        careNeeds,
        requiredWorkerType,
        cityArea,
        shiftType,
        budgetBdt,
        preferredWorkerId,
        contactPhone,
        streetAddress,
        familyEmails,
      });
      setSubmittedRequestId(id);
      setCareNeeds('');
      setPatientAgeLabel('');
      setStreetAddress('');
      setPreferredWorkerId('');
    } finally {
      setSubmitting(false);
    }
  };

  // The client chooses a worker; Carepoint's care team then approves and starts the care.
  const handleAcceptApplication = async (req: CareRequest, app: WorkerApplication) => {
    const matchedWorker = workers.find((w) => w.uid === app.workerUid);
    if (!matchedWorker) {
      setActionNotice('This worker is not available right now. Please choose another, or Carepoint can assign one for you.');
      return;
    }
    const pName = patientNameMap[req.id]?.trim() || `${req.clientFirstName}'s Family Member`;
    const dContact = doctorContactMap[req.id]?.trim() || '';
    await chooseWorkerForRequest({
      request: req,
      workerUid: matchedWorker.uid,
      patientName: pName,
      doctorContact: dContact,
      applicationId: app.id,
    });
    setActionNotice(
      `You chose ${matchedWorker.fullName}. Carepoint's care team will confirm and start the care. Once it starts, you'll see live updates in the Family Monitor.`
    );
  };

  const SERVICE_VISUAL_CONFIG: Record<
    PatientCategory,
    { icon: React.ReactNode; shortTitle: string; shortNote: string; image: string }
  > = {
    elder_parent: {
      icon: <Users className="w-4 h-4" />,
      shortTitle: 'Elder Care',
      shortNote: 'Trained Caregiver · Mobility, Meals & BP',
      image: '/src/assets/images/service_elder_care_1796162047226.jpg',
    },
    child_infant: {
      icon: <Heart className="w-4 h-4" />,
      shortTitle: 'Child Care',
      shortNote: 'Pediatric Caregiver · Feeding & Safety',
      image: '/src/assets/images/service_child_care_1796162048242.jpg',
    },
    post_surgery: {
      icon: <Stethoscope className="w-4 h-4" />,
      shortTitle: 'Nurse Support',
      shortNote: 'BNMC Reg. Nurse · Wound, IV & SpO2',
      image: '/src/assets/images/service_nursing_home_1796162047658.jpg',
    },
    special_needs: {
      icon: <ShieldCheck className="w-4 h-4" />,
      shortTitle: 'Special Care',
      shortNote: 'Nurse or Caregiver · Stroke & Rehab',
      image: '/src/assets/images/hero_dhaka_caregiver_1796162047139.jpg',
    },
  };

  return (
    <div className="space-y-14 pb-20">
      {/* 1. Hero Section + Overlapping Services Band */}
      <section className="relative">
        <div className="bg-precision-grid border-b border-[#DCE6F7]">
          <div className="max-w-[1320px] mx-auto px-6 pt-10 pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Hero Left Column */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#C9DAFB] text-xs font-semibold text-[#1E50C8] shadow-xs">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Trusted. Professional. Verified.</span>
                </div>

                <h1
                  className="font-display font-bold text-[#0B1F52] tracking-tight leading-[1.06]"
                  style={{ fontSize: 'clamp(2.45rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
                >
                  Better Care.{' '}
                  <span className="block text-[#1E50C8]">A Healthier Tomorrow.</span>
                </h1>

                <p className="text-[16px] text-slate-600 leading-[1.65] max-w-[54ch]">
                  Carepoint connects families across Bangladesh with NID-verified caregivers and
                  BNMC-registered nurses for aging parents, children, and post-surgery home recovery
                  with hourly vitals tracking.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <button
                    type="button"
                    onClick={() => jumpToRequestForm()}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-sm"
                  >
                    Find Care Services
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchPanel('worker')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0B1F52] bg-white border border-[#C9DAFB] hover:bg-[#EBF2FF] rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    Register as Nurse or Caregiver
                  </button>
                </div>

                {/* 3 Grounded Trust Points matching the visual footer of Hero */}
                <div className="pt-6 border-t border-[#DCE6F7] grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#C9DAFB] flex items-center justify-center text-[#1E50C8] shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#0B1F52]">100% Verified</p>
                      <p className="text-xs text-slate-500">NID &amp; BNMC Screened</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#C9DAFB] flex items-center justify-center text-[#1E50C8] shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#0B1F52] tabular-nums">
                        {workers.length} Active Staff
                      </p>
                      <p className="text-xs text-slate-500">Nurses &amp; Caregivers</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#C9DAFB] flex items-center justify-center text-[#1E50C8] shrink-0">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#0B1F52] tabular-nums">
                        {BANGLADESH_AREAS.length} Zones
                      </p>
                      <p className="text-xs text-slate-500">Across Bangladesh</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hero Right Column: Curved Atmospheric Backdrop + Floating Care Cards + Interactive Command Dock */}
              <div className="lg:col-span-6 relative">
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute -inset-3 rounded-[36px] bg-gradient-to-br from-[#2B63E8]/20 via-[#1E50C8]/10 to-transparent -rotate-2"
                />
                <div className="relative h-[430px] sm:h-[480px] rounded-3xl overflow-hidden border-2 border-white shadow-[0_26px_60px_-24px_rgba(11,31,82,0.28)] bg-[#0B1F52]">
                  <ResilientImage
                    src="/src/assets/images/hero_dhaka_caregiver_1796162047139.jpg"
                    alt="Bangladeshi registered nurse supporting an elderly parent at home"
                    className="w-full h-full object-cover"
                    fallbackTitle="Home Nursing & Elder Care in Bangladesh"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#08173E]/90 via-[#0B1F52]/20 to-transparent"
                  />

                  {/* Top-Right Floating Care Update Card */}
                  <div className="hidden sm:flex absolute top-4 right-4 bg-white/95 backdrop-blur-md border border-[#DCE6F7] rounded-2xl p-3 shadow-lg items-center gap-3 max-w-[235px]">
                    <div className="w-9 h-9 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0">
                      <ClipboardCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1F52] truncate">Care Update</p>
                      <p className="text-[11px] text-slate-600 truncate">
                        Vitals &amp; medicine logged
                      </p>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>

                  {/* Mid-Right Floating Health Status Card */}
                  <div className="hidden sm:flex absolute right-4 bottom-32 bg-white/95 backdrop-blur-md border border-[#DCE6F7] rounded-2xl px-3.5 py-2.5 shadow-lg items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                      <HeartPulse className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 font-medium">Health Status</p>
                      <p className="text-xs font-bold text-emerald-700">Stable</p>
                    </div>
                    <svg
                      viewBox="0 0 46 20"
                      className="w-11 h-5 shrink-0"
                      aria-hidden="true"
                    >
                      <polyline
                        fill="none"
                        stroke="#1E50C8"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="2,14 10,12 18,5 26,15 34,8 44,10"
                      />
                    </svg>
                  </div>

                  {/* Bottom Interactive Home Care Command Dock */}
                  <div className="absolute bottom-4 left-4 right-4 bg-[#08173E]/90 backdrop-blur-md border border-sky-300/20 rounded-2xl p-4 text-white space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                      <span className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5" />
                        Home Care Command
                      </span>
                      <div className="inline-flex items-center p-0.5 bg-white/10 border border-white/15 rounded-lg text-[11px]">
                        {(
                          [
                            { id: 'telemetry', label: 'Vitals' },
                            { id: 'needs', label: 'What You Need' },
                            { id: 'network', label: 'Staff' },
                          ] as const
                        ).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setHeroDockTab(t.id)}
                            className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                              heroDockTab === t.id
                                ? 'bg-[#38BDF8] text-[#08173E] font-semibold'
                                : 'text-white/80 hover:text-white'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {heroDockTab === 'telemetry' && (
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Shift Vitals</span>
                          <span className="font-mono font-semibold text-white">BP · SpO2 · Temp</span>
                        </div>
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Screening</span>
                          <span className="font-mono font-semibold text-sky-300">NID &amp; BNMC</span>
                        </div>
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Family Viewers</span>
                          <span className="font-mono font-semibold text-white">Up to 6 Emails</span>
                        </div>
                      </div>
                    )}

                    {heroDockTab === 'needs' && (
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Elder / Parent</span>
                          <span className="font-semibold text-white">Caregiver · BP &amp; Meals</span>
                        </div>
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Child / Infant</span>
                          <span className="font-semibold text-sky-300">Nanny · Feed &amp; Nap</span>
                        </div>
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Post-Surgery</span>
                          <span className="font-semibold text-white">Nurse · Wound &amp; IV</span>
                        </div>
                      </div>
                    )}

                    {heroDockTab === 'network' && (
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Reg. Nurses</span>
                          <span className="font-mono font-semibold text-sky-300 tabular-nums">
                            {nurseCount} verified
                          </span>
                        </div>
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Caregivers</span>
                          <span className="font-mono font-semibold text-white tabular-nums">
                            {caregiverCount} verified
                          </span>
                        </div>
                        <div>
                          <span className="text-blue-200/70 block text-[11px]">Coverage</span>
                          <span className="font-mono font-semibold text-white tabular-nums">
                            {BANGLADESH_AREAS.length} Zones
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Overlapping Floating Service Band ("Our Services — Choose the Care You Need") */}
        <div
          id="services-section"
          ref={servicesSectionRef as React.RefObject<HTMLDivElement>}
          className="max-w-[1320px] mx-auto px-6 -mt-10 relative z-10 scroll-mt-24"
        >
          <div className="bg-white border border-[#DCE6F7] rounded-3xl p-6 sm:p-8 shadow-[0_24px_56px_-24px_rgba(11,31,82,0.16)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
              <div className="lg:col-span-3 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#1E50C8] mb-1">Our Services</p>
                  <h2 className="font-display text-2xl sm:text-[28px] font-bold text-[#0B1F52] tracking-tight leading-tight">
                    Choose the Care You Need
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-2.5 leading-relaxed">
                    From elderly parent companionship to child care and home nursing, pick the exact
                    support needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    estimatorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Care Needs
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {SERVICE_CARDS.map((card) => {
                  const vis = SERVICE_VISUAL_CONFIG[card.id];
                  return (
                    <article
                      key={card.id}
                      className="group bg-[#F7FAFF] hover:bg-white border border-[#DCE6F7] rounded-2xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-md"
                    >
                      <div>
                        <div className="h-28 bg-[#EBF2FF] overflow-hidden">
                          <ResilientImage
                            src={vis.image}
                            alt={card.title}
                            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                            fallbackTitle={card.title}
                          />
                        </div>
                        <div className="px-4 pb-4">
                          <div className="-mt-5 mb-2.5 relative z-10 w-10 h-10 rounded-full bg-[#EBF2FF] border-2 border-white text-[#1E50C8] flex items-center justify-center shadow-xs">
                            {vis.icon}
                          </div>
                          <h3 className="font-display text-base font-bold text-[#0B1F52]">
                            {vis.shortTitle}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {vis.shortNote}
                          </p>
                        </div>
                      </div>
                      <div className="px-4 pb-4 flex items-center justify-between">
                        <Link
                          to={`/services/${getServiceByCategory(card.id)?.slug ?? ''}`}
                          className="text-[11px] font-mono font-medium text-[#1E50C8] hover:underline"
                        >
                          {card.index} View service
                        </Link>
                        <Link
                          to={`/services/${getServiceByCategory(card.id)?.slug ?? ''}`}
                          aria-label={`Open ${vis.shortTitle}`}
                          className="w-8 h-8 rounded-full border border-[#C9DAFB] bg-white text-[#1E50C8] hover:bg-[#1E50C8] hover:text-white flex items-center justify-center transition-colors shrink-0"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. About Us & Live Family Care Monitoring Showcase */}
      <section
        id="about-section"
        ref={whyUsSectionRef}
        className="max-w-[1320px] mx-auto px-6 scroll-mt-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Royal-Cobalt Tablet Monitoring Showcase */}
          <div className="lg:col-span-8 bg-royal-showcase text-white rounded-3xl p-6 sm:p-8 shadow-[0_24px_56px_-24px_rgba(11,31,82,0.34)] grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
            <div className="xl:col-span-5 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center">
                  <HeartPulse className="w-5 h-5 text-sky-200" />
                </div>
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Live Family Care Monitoring
                </h2>
                <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed">
                  Stay connected with aging parents or young children across Dhaka and worldwide—anytime.
                </p>
                <ul className="space-y-2.5 text-xs text-blue-50 pt-1">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>Hourly vitals, meals &amp; medication logs</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>Interactive SpO2, pulse &amp; fever curves</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>Signed end-of-day clinical reports</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>Share access with up to 6 family emails</span>
                  </li>
                </ul>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => onSwitchPanel('family')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold text-[#0B1F52] bg-white hover:bg-[#EBF2FF] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-sm"
                >
                  View Family Dashboard
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Realistic Embedded Tablet Dashboard Frame */}
            <div className="xl:col-span-7 bg-[#F5F8FE] text-slate-900 rounded-2xl border-[5px] border-[#071538]/90 shadow-2xl overflow-hidden">
              <div className="bg-white border-b border-[#DCE6F7] px-4 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-display font-bold text-[#0B1F52]">
                  Carepoint · Family Monitor
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                  Sample Live Preview
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12">
                {/* Mini Tablet Sidebar */}
                <div className="sm:col-span-4 bg-[#102B6E] text-white p-3 space-y-1.5 text-[11px]">
                  {REPORT_PREVIEW_SLOTS.map((slot) => {
                    const active = slot.id === previewSlotId;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setPreviewSlotId(slot.id)}
                        className={`w-full text-left px-2.5 py-2 rounded-lg font-medium transition-colors flex items-center justify-between gap-1 ${
                          active
                            ? 'bg-white text-[#0B1F52] font-semibold'
                            : 'text-blue-100/80 hover:bg-white/10'
                        }`}
                      >
                        <span className="truncate">{slot.tabLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Tablet Screen Content */}
                <div className="sm:col-span-8 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0B1F52]">Elder Parent Care Record</p>
                      <p className="text-[11px] text-slate-500">
                        Illustrative Entry · {activePreviewSlot.time}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#1E50C8] bg-[#EBF2FF] border border-[#C9DAFB] px-2 py-0.5 rounded-md">
                      Normal
                    </span>
                  </div>

                  {/* Mini Health Summary Curve */}
                  <div className="bg-white border border-[#DCE6F7] rounded-xl p-2.5 flex items-center justify-between gap-3">
                    <div className="text-[11px]">
                      <span className="font-semibold text-[#0B1F52] block">Health Summary</span>
                      <span className="text-slate-500">Daytime vitals stability</span>
                    </div>
                    <svg
                      viewBox="0 0 150 32"
                      className="w-32 h-7 shrink-0"
                      role="img"
                      aria-label="Sample vital curve in family dashboard"
                    >
                      <polyline
                        fill="none"
                        stroke="#1E50C8"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points="4,22 38,18 75,11 112,17 146,12"
                      />
                      <circle cx="4" cy="22" r="2.5" fill="#1E50C8" />
                      <circle cx="75" cy="11" r="2.5" fill="#1E50C8" />
                      <circle cx="146" cy="12" r="2.5" fill="#1E50C8" />
                    </svg>
                  </div>

                  {activePreviewSlot.type === 'hourly' ? (
                    <div className="space-y-2 text-[11px]">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-white border border-[#DCE6F7] rounded-lg p-2">
                          <span className="text-slate-500 block">BP</span>
                          <span className="font-mono font-semibold text-[#0B1F52]">
                            {activePreviewSlot.bp}
                          </span>
                        </div>
                        <div className="bg-white border border-[#DCE6F7] rounded-lg p-2">
                          <span className="text-slate-500 block">Pulse</span>
                          <span className="font-mono font-semibold text-[#0B1F52]">
                            {activePreviewSlot.pulse}
                          </span>
                        </div>
                        <div className="bg-white border border-[#DCE6F7] rounded-lg p-2">
                          <span className="text-slate-500 block">SpO2</span>
                          <span className="font-mono font-semibold text-[#1E50C8]">
                            {activePreviewSlot.spo2}
                          </span>
                        </div>
                      </div>
                      <div className="bg-white border border-[#DCE6F7] rounded-lg p-2.5 space-y-1 text-slate-700">
                        <p className="truncate">
                          <span className="font-semibold text-[#0B1F52]">Medicine:</span>{' '}
                          {activePreviewSlot.medication}
                        </p>
                        <p className="truncate">
                          <span className="font-semibold text-[#0B1F52]">Meal:</span>{' '}
                          {activePreviewSlot.meal}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-[#DCE6F7] rounded-lg p-3 space-y-1.5 text-[11px] text-slate-700">
                      <p className="font-semibold text-[#0B1F52]">
                        Daily Wrap-Up · Condition: {activePreviewSlot.condition}
                      </p>
                      <p className="line-clamp-3 leading-relaxed">{activePreviewSlot.summary}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Powerful Features — "More Than Just Caregiving" */}
          <div className="lg:col-span-4 bg-white border border-[#DCE6F7] rounded-3xl p-7 flex flex-col justify-between space-y-6 shadow-[0_18px_42px_-24px_rgba(11,31,82,0.12)]">
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#1E50C8] mb-1">Powerful Features</p>
                <h2 className="font-display text-2xl font-bold text-[#0B1F52] tracking-tight leading-snug">
                  More Than Just Caregiving
                </h2>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F52]">
                      Verified &amp; Trained Staff
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      NID reference, address, and BNMC credentials reviewed by Super Admin before
                      any home placement.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F52]">Smart Needs Matching</h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      See which specialist tier, vital checks, and home setup your loved one needs
                      before booking.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F52]">Hourly Family Monitoring</h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Track BP, pulse, fever, meals, and medicines live from Dhaka or abroad.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F52]">
                      AI Parent Doctor &amp; Diet Advisor
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Unlocked after onboarding: AI guides what your parents should do, eat, and
                      watch out for each day.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F52]">Privacy-Protected Dispatch</h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Street addresses and personal phones remain isolated until an approved care
                      case begins.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                aiDoctorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="inline-flex items-center justify-between w-full px-4 py-3 text-xs font-semibold text-[#0B1F52] bg-[#EBF2FF] hover:bg-[#DCE9FC] border border-[#C9DAFB] rounded-xl transition-colors"
            >
              <span>Preview AI Parent Doctor Service</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 2A. AI Parent Doctor Showcase (Visual Preview + Unlocked After Onboarding) */}
      <section ref={aiDoctorSectionRef} className="max-w-[1320px] mx-auto px-6">
        <div className="bg-white border border-[#DCE6F7] rounded-3xl p-7 sm:p-10 shadow-[0_22px_50px_-24px_rgba(11,31,82,0.16)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Explanation & Post-Onboarding Unlock Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E50C8]">
                <Stethoscope className="w-4 h-4 shrink-0" />
                <span>AI Parent Doctor · Included After Family Onboarding</span>
              </div>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F52] tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                AI Doctor Guidance for Your Parents — Unlocked After Onboarding
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-[56ch]">
                Once you complete onboarding with Carepoint, your family also receives our{' '}
                <span className="font-semibold text-[#0B1F52]">
                  AI Parent Doctor &amp; Nutrition Advisor
                </span>{' '}
                inside the Family Monitor panel. Acting like a supportive home-care physician guide,
                it advises what your parents should do and what Bangladeshi home meals they should
                eat every day.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0 mt-0.5">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F52]">
                    What Your Parents Should Do Each Day
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Personalized daily care steps, safe gentle walking or rest routines, BP/sugar
                    check reminders, and medication timing discipline.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0 mt-0.5">
                  <Utensils className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F52]">
                    What to Eat &amp; Hydration (Bangladesh Home Diet)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Condition-matched meal guidance with familiar home foods—such as soft khichuri,
                    fish, dal, greens, and low-salt or diabetic-friendly options.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EBF2FF] text-[#1E50C8] flex items-center justify-center shrink-0 mt-0.5">
                  <HeartPulse className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F52]">
                    Physician Warning Signs &amp; Care Alerts
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Clear escalation signs telling families and caregivers when an in-person BMDC
                    doctor or hospital visit is needed.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#F5F8FE] border border-[#C9DAFB] rounded-2xl space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F52]">
                <Lock className="w-3.5 h-3.5 text-[#1E50C8] shrink-0" />
                <span>Available Automatically After Onboarding</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Sign in with Google and submit your care request to onboard your parent&apos;s
                profile. You&apos;ll unlock live AI Parent Doctor guidance alongside hourly caregiver
                reports inside your Family Monitor dashboard.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {user ? (
                  <button
                    type="button"
                    onClick={() => onSwitchPanel('family')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#1E50C8] hover:bg-[#1740A6] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
                  >
                    Open AI Parent Doctor in Family Panel
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => jumpToRequestForm('elder_parent')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
                  >
                    Start Onboarding to Unlock
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSwitchPanel('family')}
                  className="px-4 py-2.5 text-xs font-semibold text-[#0B1F52] bg-white border border-[#C9DAFB] hover:bg-[#EBF2FF] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  View Family Monitor
                </button>
              </div>
            </div>
          </div>

          {/* Right Visual Image Preview Column */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-[#C9DAFB] bg-[#EBF2FF] aspect-[4/3] shadow-sm">
              <ResilientImage
                src="/src/assets/images/ai_doctor_showcase_1796165395273.jpg"
                alt="AI Parent Doctor tablet displaying daily care actions, vitals chart, and Bangladeshi balanced meal recommendations for aging parents at home"
                className="w-full h-full object-cover"
                fallbackTitle="AI Parent Doctor & Diet Advisor Preview"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#08173E]/90 via-[#08173E]/45 to-transparent"
              />
              <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-white">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    AI Parent Doctor &amp; Balanced Meal Advisor
                  </p>
                  <p className="text-[11px] text-blue-100/90 truncate">
                    What to do today · What to eat · Doctor watch-signs
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#08173E] bg-white px-3 py-1 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto">
                  Unlocked After Onboarding
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2B. Quick Care Finder Bar + 4-Step Workflow Strip */}
      <section className="max-w-[1320px] mx-auto px-6 space-y-8">
        <div className="bg-obsidian-grid text-white border border-[#1E3B7E] rounded-3xl p-5 sm:p-7 shadow-[0_18px_42px_-24px_rgba(11,31,82,0.3)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-mono text-sky-300 mb-1.5">
                Quick Care Finder · Who Needs Support?
              </label>
              <select
                value={quickCat}
                onChange={(e) => setQuickCat(e.target.value as PatientCategory)}
                className="w-full px-3.5 py-2.5 text-xs bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                {(Object.keys(PATIENT_CATEGORY_LABELS) as PatientCategory[]).map((k) => (
                  <option key={k} value={k} className="text-slate-900">
                    {PATIENT_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label className="block text-[11px] font-mono text-blue-200/80 mb-1.5">
                Bangladesh City / Zone
              </label>
              <select
                value={quickArea}
                onChange={(e) => setQuickArea(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                <option value="all" className="text-slate-900">
                  All Zones in Bangladesh
                </option>
                {BANGLADESH_AREAS.map((area) => (
                  <option key={area} value={area} className="text-slate-900">
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-mono text-blue-200/80 mb-1.5">
                Shift Schedule
              </label>
              <select
                value={quickShift}
                onChange={(e) => setQuickShift(e.target.value as ShiftType)}
                className="w-full px-3.5 py-2.5 text-xs bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                {(Object.keys(SHIFT_TYPE_LABELS) as ShiftType[]).map((s) => (
                  <option key={s} value={s} className="text-slate-900">
                    {SHIFT_TYPE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 lg:pt-0">
              <div className="text-xs min-w-0">
                <span className="text-sky-300 font-semibold block truncate">
                  Need: {quickFinderStats.guide.specialistNeeded}
                </span>
                <span className="text-blue-100/85 block truncate">
                  {quickFinderStats.guide.hourlyFocus} ·{' '}
                  <span className="font-mono text-white tabular-nums">
                    {quickFinderStats.count} staff
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAreaFilter(quickArea);
                    setWorkerFilter(
                      quickFinderStats.recommendedTier === 'nurse' ? 'nurse' : 'all'
                    );
                    directorySectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
                  }}
                  className="px-3.5 py-2.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  Filter Staff
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (quickArea !== 'all') setCityArea(quickArea);
                    setShiftType(quickShift);
                    setCareNeeds(quickFinderStats.guide.requestSummary);
                    jumpToRequestForm(quickCat, quickFinderStats.recommendedTier);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0B1F52] bg-white hover:bg-[#EBF2FF] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  Start Request
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 4-column workflow strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#DCE6F7] rounded-3xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#DCE6F7] overflow-hidden shadow-xs">
          <div className="p-7 hover:bg-[#F7FAFF] transition-colors">
            <p className="text-xs font-mono font-semibold text-[#1E50C8] mb-2">01. Client Choice</p>
            <h3 className="text-sm font-bold text-[#0B1F52]">Define Care Needs</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Select elder parent, child, or post-op support, area in Bangladesh, and shift hours.
            </p>
          </div>
          <div className="p-7 hover:bg-[#F7FAFF] transition-colors">
            <p className="text-xs font-mono font-semibold text-[#1E50C8] mb-2">02. Agency Vetting</p>
            <h3 className="text-sm font-bold text-[#0B1F52]">Verified Nurses &amp; Staff</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Every caregiver and BNMC-registered nurse undergoes NID and credential verification.
            </p>
          </div>
          <div className="p-7 hover:bg-[#F7FAFF] transition-colors">
            <p className="text-xs font-mono font-semibold text-[#1E50C8] mb-2">03. Worker Matching</p>
            <h3 className="text-sm font-bold text-[#0B1F52]">Mutual Worker Selection</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Verified staff apply directly to matching client choices for transparent dispatch.
            </p>
          </div>
          <div className="p-7 hover:bg-[#F7FAFF] transition-colors">
            <p className="text-xs font-mono font-semibold text-[#1E50C8] mb-2">04. Family Panel</p>
            <h3 className="text-sm font-bold text-[#0B1F52]">Hourly &amp; Daily Reports</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Families at home or abroad monitor blood pressure, meals, medicine, and daily summaries.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Smart Clinical Care Matcher & Bangladesh Zone Coverage Explorer */}
      <section ref={matcherSectionRef} className="max-w-[1320px] mx-auto px-6 space-y-10">
        {/* Smart Care Matcher */}
        <div className="bg-obsidian-grid text-white rounded-3xl border border-[#1E3B7E] p-7 sm:p-10 space-y-8 shadow-[0_24px_56px_-24px_rgba(11,31,82,0.3)]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="text-xs font-mono font-semibold text-sky-300 tracking-wide flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                Precision Care Matcher
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1.5">
                Match Clinical Needs to the Right Specialist &amp; Shift
              </h2>
            </div>
            <p className="text-xs text-blue-100/80 max-w-md leading-relaxed">
              Select your parent&apos;s or child&apos;s condition to view recommended clinical
              protocols, matching verified staff in our live registry, and one-click form setup.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {CARE_MATCH_PRESETS.map((preset) => {
                const active = preset.id === activeMatchPreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedMatchId(preset.id)}
                    className={`text-left px-4 py-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#1E50C8] border-sky-300/70 text-white shadow-sm'
                        : 'bg-white/5 border-white/10 text-blue-100 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-sm font-medium">{preset.title}</span>
                    <ArrowRight
                      className={`w-4 h-4 shrink-0 ${active ? 'text-sky-200' : 'text-white/40'}`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 bg-[#08173E]/85 border border-white/15 rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-sky-300">Recommended Care Protocol</p>
                    <h3 className="font-display text-xl font-bold text-white mt-1">
                      {activeMatchPreset.title}
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-sky-200 bg-white/10 border border-white/15 px-3 py-1.5 rounded-lg">
                    {activeMatchPreset.workerType === 'nurse'
                      ? 'Registered Nurse Tier'
                      : activeMatchPreset.workerType === 'caregiver'
                      ? 'Trained Caregiver Tier'
                      : 'Nurse or Senior Caregiver'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl">
                    <span className="text-blue-200/70 block">Recommended Schedule</span>
                    <span className="font-semibold text-white mt-0.5 block">
                      {SHIFT_TYPE_LABELS[activeMatchPreset.shift]}
                    </span>
                  </div>
                  <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl">
                    <span className="text-blue-200/70 block">Family Monitor Cadence</span>
                    <span className="font-semibold text-sky-200 mt-0.5 block">
                      {activeMatchPreset.cadence}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-white/85 mb-2">
                    Included Caregiver Checklist:
                  </p>
                  <ul className="space-y-1.5 text-xs text-blue-100/90">
                    {activeMatchPreset.checklist.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-blue-100/85">
                    Live Specialty Matches in Registry:{' '}
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {matchedPresetWorkers.length}
                    </span>{' '}
                    verified staff
                  </span>
                  {matchedPresetWorkers[0] && (
                    <span className="font-mono text-sky-200">
                      Top Match: {matchedPresetWorkers[0].fullName}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                <span className="text-xs text-blue-200/70">
                  Pre-fills category, shift &amp; care notes below.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShiftType(activeMatchPreset.shift);
                    setCareNeeds(activeMatchPreset.prefillNeeds);
                    jumpToRequestForm(
                      activeMatchPreset.category,
                      activeMatchPreset.workerType,
                      matchedPresetWorkers[0]?.uid
                    );
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0B1F52] bg-white hover:bg-[#EBF2FF] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  Apply to Care Request Form
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Bangladesh Zone Coverage Matrix */}
        <div className="bg-white border border-[#DCE6F7] rounded-3xl p-7 sm:p-9 space-y-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono font-semibold text-[#1E50C8] tracking-wide flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                Bangladesh Zone Coverage
              </p>
              <h2 className="font-display text-2xl font-bold text-[#0B1F52] tracking-tight mt-1">
                Live Verified Staff Coverage by City &amp; Dhaka Zone
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Select a zone to inspect active nurses &amp; caregivers and pre-set your care area.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {zoneStats.map((z) => {
              const active = z.area === activeZoneStat.area;
              return (
                <button
                  key={z.area}
                  type="button"
                  onClick={() => setSelectedZone(z.area)}
                  className={`p-3.5 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-[#0B1F52] text-white border-[#0B1F52]'
                      : 'bg-[#F7FAFF] text-slate-800 border-[#DCE6F7] hover:border-[#1E50C8]'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{z.area.split(',')[0]}</p>
                  <p
                    className={`text-[11px] font-mono tabular-nums mt-1 ${
                      active ? 'text-sky-300' : 'text-slate-500'
                    }`}
                  >
                    {z.total} verified
                  </p>
                </button>
              );
            })}
          </div>

          <div className="p-5 bg-[#F5F8FE] border border-[#DCE6F7] rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#0B1F52]">{activeZoneStat.area}</p>
              <p className="text-xs text-slate-600">
                <span className="font-mono font-semibold text-[#0B1F52] tabular-nums">
                  {activeZoneStat.nurses}
                </span>{' '}
                Registered Nurses ·{' '}
                <span className="font-mono font-semibold text-[#0B1F52] tabular-nums">
                  {activeZoneStat.caregivers}
                </span>{' '}
                Trained Caregivers available · Hourly Family Monitor active
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAreaFilter(activeZoneStat.area);
                  directorySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="px-4 py-2 text-xs font-semibold text-[#0B1F52] bg-white border border-[#C9DAFB] hover:bg-[#EBF2FF] rounded-xl transition-colors"
              >
                Filter Directory ({activeZoneStat.total})
              </button>
              <button
                type="button"
                onClick={() => {
                  setCityArea(activeZoneStat.area);
                  jumpToRequestForm();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E50C8] hover:bg-[#1740A6] rounded-xl transition-colors"
              >
                Request in {activeZoneStat.area.split(',')[0]}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Care Needs Guide & Clinical Report Detail Preview */}
      <section ref={estimatorSectionRef} className="max-w-[1320px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Interactive Care Needs Planner */}
          <div className="lg:col-span-6 bg-white border border-[#DCE6F7] rounded-3xl p-7 sm:p-8 flex flex-col justify-between space-y-6 shadow-xs">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#1E50C8] mb-1">Care Needs Guide</p>
                  <h2 className="font-display text-2xl font-bold text-[#0B1F52] tracking-tight">
                    See Exactly What Your Family Would Need
                  </h2>
                </div>
                <ClipboardList className="w-5 h-5 text-[#1E50C8] shrink-0 mt-1" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Support Category
                  </label>
                  <select
                    value={estCategory}
                    onChange={(e) => setEstCategory(e.target.value as PatientCategory)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F7FAFF] border border-[#C9DAFB] rounded-xl text-[#0B1F52] focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  >
                    {(Object.keys(PATIENT_CATEGORY_LABELS) as PatientCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {PATIENT_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Professional Tier
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl">
                    {(['caregiver', 'nurse'] as const).map((wt) => (
                      <button
                        key={wt}
                        type="button"
                        onClick={() => setEstWorkerType(wt)}
                        className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                          estWorkerType === wt
                            ? 'bg-white text-[#0B1F52] shadow-xs'
                            : 'text-slate-600 hover:text-[#0B1F52]'
                        }`}
                      >
                        {wt === 'nurse' ? 'Reg. Nurse' : 'Caregiver'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Shift Duration
                  </label>
                  <select
                    value={estShift}
                    onChange={(e) => setEstShift(e.target.value as ShiftType)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F7FAFF] border border-[#C9DAFB] rounded-xl text-[#0B1F52] focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  >
                    {(Object.keys(SHIFT_TYPE_LABELS) as ShiftType[]).map((s) => (
                      <option key={s} value={s}>
                        {SHIFT_TYPE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Care Plan Period
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl">
                    {([7, 15, 30] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setEstDays(d)}
                        className={`py-2 text-xs font-mono font-semibold rounded-lg transition-colors tabular-nums ${
                          estDays === d
                            ? 'bg-white text-[#0B1F52] shadow-xs'
                            : 'text-slate-600 hover:text-[#0B1F52]'
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#F5F8FE] border border-[#DCE6F7] rounded-2xl space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#0B1F52]">
                    What to Prepare at Home ({estDays}-Day Plan)
                  </span>
                  <span className="font-mono text-[#1E50C8] font-medium">
                    {estWorkerType === 'nurse' ? 'BNMC Reg. Nurse' : 'Trained Caregiver'}
                  </span>
                </div>
                <ul className="space-y-1.5 text-slate-700">
                  {activeNeedGuide.homeItems.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1E50C8] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-5 border-t border-[#DCE6F7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Recommended Care Focus</p>
                <p className="text-sm font-semibold text-[#0B1F52] mt-0.5">
                  {activeNeedGuide.specialistNeeded} · {activeNeedGuide.hourlyFocus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShiftType(estShift);
                  setCareNeeds(activeNeedGuide.requestSummary);
                  jumpToRequestForm(estCategory, estWorkerType);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Use These Requirements
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive Family Reporting Preview */}
          <div className="lg:col-span-6 bg-white border border-[#DCE6F7] rounded-3xl p-7 sm:p-8 flex flex-col justify-between space-y-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#1E50C8] mb-1">
                    Illustrative Family Panel Preview
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#0B1F52] tracking-tight">
                    See What Families Receive Every Hour
                  </h2>
                </div>
                <FileText className="w-5 h-5 text-[#1E50C8] shrink-0 mt-1" />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl">
                {REPORT_PREVIEW_SLOTS.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setPreviewSlotId(slot.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      previewSlotId === slot.id
                        ? 'bg-white text-[#0B1F52] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1F52]'
                    }`}
                  >
                    {slot.tabLabel}
                  </button>
                ))}
              </div>

              {/* Sample SVG Vitals Waveform Trajectory */}
              <div className="px-4 py-2.5 bg-[#0B1F52] text-white rounded-xl flex items-center justify-between gap-4">
                <div className="text-[11px]">
                  <span className="text-sky-300 font-mono block">Sample Shift Vitals Curve</span>
                  <span className="text-blue-100/80">08:00 AM → 01:00 PM → 07:00 PM</span>
                </div>
                <svg
                  viewBox="0 0 180 34"
                  className="w-36 h-8 shrink-0"
                  role="img"
                  aria-label="Illustrative vital stability curve"
                >
                  <polyline
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points="6,22 45,18 90,12 135,20 174,14"
                  />
                  <circle cx="6" cy="22" r="2.5" fill="#7DD3FC" />
                  <circle cx="90" cy="12" r="2.5" fill="#7DD3FC" />
                  <circle cx="174" cy="14" r="2.5" fill="#7DD3FC" />
                </svg>
              </div>

              {activePreviewSlot.type === 'hourly' ? (
                <div className="space-y-3.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0B1F52]">
                      <Clock className="w-3.5 h-3.5 text-[#1E50C8]" />
                      Sample Entry · {activePreviewSlot.time}
                    </span>
                    <span className="font-medium text-emerald-700">Status: Normal</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3.5 bg-[#F5F8FE] border border-[#DCE6F7] rounded-xl text-xs">
                    <div>
                      <span className="text-slate-500 block">BP</span>
                      <span className="font-mono font-semibold text-[#0B1F52] tabular-nums">
                        {activePreviewSlot.bp}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Pulse</span>
                      <span className="font-mono font-semibold text-[#0B1F52] tabular-nums">
                        {activePreviewSlot.pulse}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Temp</span>
                      <span className="font-mono font-semibold text-[#0B1F52] tabular-nums">
                        {activePreviewSlot.temp}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">SpO2</span>
                      <span className="font-mono font-semibold text-[#1E50C8] tabular-nums">
                        {activePreviewSlot.spo2}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Sugar</span>
                      <span className="font-mono font-semibold text-[#0B1F52] tabular-nums">
                        {activePreviewSlot.sugar}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-700 space-y-1.5">
                    <p>
                      <span className="font-semibold text-[#0B1F52]">Medication:</span>{' '}
                      {activePreviewSlot.medication}
                    </p>
                    <p>
                      <span className="font-semibold text-[#0B1F52]">Meal &amp; Fluids:</span>{' '}
                      {activePreviewSlot.meal}
                    </p>
                    <p className="text-slate-600 pt-1 leading-relaxed">
                      {activePreviewSlot.notes}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-1 text-xs text-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#0B1F52]">
                      End-of-Day Summary · {activePreviewSlot.time}
                    </span>
                    <span className="font-semibold text-[#1E50C8]">
                      Condition: {activePreviewSlot.condition}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed bg-[#F5F8FE] border border-[#DCE6F7] rounded-xl p-3.5">
                    {activePreviewSlot.summary}
                  </p>
                  <p>
                    <span className="font-semibold text-[#0B1F52]">Medications:</span>{' '}
                    {activePreviewSlot.medications}
                  </p>
                  <p>
                    <span className="font-semibold text-[#0B1F52]">Sleep &amp; Appetite:</span>{' '}
                    {activePreviewSlot.sleepAppetite}
                  </p>
                  <p>
                    <span className="font-semibold text-[#0B1F52]">Next Shift Handover:</span>{' '}
                    {activePreviewSlot.nextShift}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DCE6F7] flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Live reports appear in Family Monitor once a care case starts.
              </span>
              <button
                type="button"
                onClick={() => onSwitchPanel('family')}
                className="text-xs font-semibold text-[#1E50C8] hover:underline whitespace-nowrap shrink-0"
              >
                Open Live Family Monitor
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Verified Caregiver & Nurse Directory */}
      <section ref={directorySectionRef} className="max-w-[1320px] mx-auto px-6">
        <div className="border-t border-[#DCE6F7] pt-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-semibold text-[#1E50C8] mb-1.5">Verified Directory</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F52] tracking-tight">
                Verified Caregivers &amp; Registered Nurses
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">
                Approved by agency Super Admin. Choose a preferred specialist or post an open
                client choice for verified professionals to apply.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center p-1 bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl">
                {(['all', 'nurse', 'caregiver'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setWorkerFilter(tab)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      workerFilter === tab
                        ? 'bg-white text-[#0B1F52] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1F52]'
                    }`}
                  >
                    {tab === 'all' ? 'All Verified' : tab === 'nurse' ? 'Nurses' : 'Caregivers'}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by Bangladesh area"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="px-3.5 py-2 text-xs bg-white border border-[#C9DAFB] rounded-xl text-[#0B1F52] focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
              >
                <option value="all">All Areas in Bangladesh</option>
                {BANGLADESH_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search specialty or name..."
                  className="pl-9 pr-3 py-2 text-xs bg-white border border-[#C9DAFB] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E50C8] w-52"
                />
              </div>
            </div>
          </div>

          {workersLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-48 bg-white border border-[#DCE6F7] rounded-2xl p-6 animate-pulse"
                />
              ))}
            </div>
          ) : filteredWorkers.length === 0 ? (
            <div className="bg-white border border-[#DCE6F7] rounded-3xl p-12 text-center">
              <Users className="w-8 h-8 text-[#1E50C8] mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#0B1F52]">
                No Verified Profiles Match This Filter
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 max-w-lg mx-auto leading-relaxed">
                {workers.length === 0
                  ? 'Caregivers and nurses can register in the Worker Portal. Once verified by the Super Admin, their profiles appear here for client selection.'
                  : 'Try clearing your area or keyword filter, or submit an open request below so verified staff can apply.'}
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => jumpToRequestForm()}
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors"
                >
                  Post Open Care Request
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchPanel('worker')}
                  className="px-4 py-2.5 text-xs font-semibold text-[#0B1F52] bg-white border border-[#C9DAFB] hover:bg-[#EBF2FF] rounded-xl transition-colors"
                >
                  Go to Worker Portal
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredWorkers.map((w) => (
                <div
                  key={w.id}
                  className="bg-white border border-[#DCE6F7] rounded-2xl p-7 flex flex-col justify-between space-y-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          {w.workerType === 'nurse' ? 'Registered Nurse' : 'Trained Caregiver'}
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{w.experienceYears} yrs exp</span>
                        </p>
                        <h3 className="text-base font-bold text-[#0B1F52] mt-1">{w.fullName}</h3>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E50C8] bg-[#EBF2FF] border border-[#C9DAFB] px-2.5 py-0.5 rounded-full shrink-0">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-[#1E50C8] mt-2.5">{w.specialty}</p>
                    <p className="text-sm text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                      {w.bio}
                    </p>

                    <div className="mt-4 pt-3.5 border-t border-[#E6EEFA] space-y-1.5 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#1E50C8] shrink-0" />
                        <span className="truncate">{w.serviceAreas.join(', ')}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-[#1E50C8] shrink-0" />
                        <span>
                          {w.shiftTypes.map((s) => SHIFT_TYPE_LABELS[s] || s).join(' / ')}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-[#DCE6F7]">
                    <div>
                      <span className="font-mono text-base font-semibold text-[#0B1F52] tabular-nums">
                        ৳{w.dailyRateBdt.toLocaleString()}
                      </span>
                      <span className="text-xs text-slate-500"> / shift</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => jumpToRequestForm(undefined, w.workerType, w.uid)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors whitespace-nowrap shrink-0"
                    >
                      Select Caregiver
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Interactive Care Request Builder */}
      <section ref={formSectionRef} className="max-w-[1320px] mx-auto px-6">
        <div className="border-t border-[#DCE6F7] pt-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#1E50C8] mb-1.5">Request Care</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F52] tracking-tight">
                Choose the Support Your Family Needs
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Submit your patient&apos;s care requirement. Your street address and contact number
              remain strictly isolated for agency dispatch and your assigned professional only.
              Registered nurses and caregivers see the non-PII requirement summary and apply to
              assist.
            </p>

            {selectedWorkerObj && (
              <div className="p-4 bg-[#EBF2FF] border border-[#C9DAFB] rounded-2xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#1E50C8]">
                    Preferred Specialist Selected
                  </p>
                  <p className="text-sm font-bold text-[#0B1F52] mt-0.5">
                    {selectedWorkerObj.fullName} ({selectedWorkerObj.workerType})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreferredWorkerId('')}
                  className="text-xs font-semibold text-[#0B1F52] hover:underline"
                >
                  Clear
                </button>
              </div>
            )}

            <div className="p-6 bg-white border border-[#DCE6F7] rounded-2xl space-y-3 text-xs text-slate-600 shadow-xs">
              <p className="font-bold text-[#0B1F52] text-sm">
                Included with Every Active Care Placement
              </p>
              <p>01. Hour-by-hour vitals (BP, Pulse, Temp, SpO2, Blood Sugar)</p>
              <p>02. Meal, hydration, and medication adherence log</p>
              <p>03. Signed end-of-day summary report in the Family Panel</p>
              <p>04. Access for up to 6 family member emails (Dhaka or abroad)</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmitRequest}
              className="bg-white border border-[#DCE6F7] rounded-3xl p-7 sm:p-10 space-y-5 shadow-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Your Name (Client / Family Coordinator)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={clientFirstName}
                    onChange={(e) => setClientFirstName(e.target.value)}
                    placeholder="e.g., Tanvir Ahmed"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Support Category
                  </label>
                  <select
                    value={patientCategory}
                    onChange={(e) => setPatientCategory(e.target.value as PatientCategory)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  >
                    {(Object.keys(PATIENT_CATEGORY_LABELS) as PatientCategory[]).map((key) => (
                      <option key={key} value={key}>
                        {PATIENT_CATEGORY_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Patient Age / Group
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={patientAgeLabel}
                    onChange={(e) => setPatientAgeLabel(e.target.value)}
                    placeholder="e.g., 74 yrs (Father) or 2 yrs"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Caregiver or Nurse Needed
                  </label>
                  <select
                    value={requiredWorkerType}
                    onChange={(e) =>
                      setRequiredWorkerType(e.target.value as WorkerType | 'either')
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  >
                    <option value="either">Either Nurse or Caregiver</option>
                    <option value="nurse">Registered Nurse Only</option>
                    <option value="caregiver">Trained Caregiver</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Daily Shift Budget (BDT ৳)
                  </label>
                  <input
                    type="number"
                    required
                    min={300}
                    max={50000}
                    value={budgetBdt}
                    onChange={(e) => setBudgetBdt(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#C9DAFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    City &amp; Area in Bangladesh
                  </label>
                  <select
                    value={cityArea}
                    onChange={(e) => setCityArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  >
                    {BANGLADESH_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Shift Schedule
                  </label>
                  <select
                    value={shiftType}
                    onChange={(e) => setShiftType(e.target.value as ShiftType)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  >
                    {(Object.keys(SHIFT_TYPE_LABELS) as ShiftType[]).map((s) => (
                      <option key={s} value={s}>
                        {SHIFT_TYPE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Care Requirements &amp; Medical Context
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={500}
                  value={careNeeds}
                  onChange={(e) => setCareNeeds(e.target.value)}
                  placeholder="Describe daily routines, insulin/BP monitoring, post-surgery dressing, or child care timings..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E6EEFA]">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Contact Phone (Private)
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={30}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+880 17XX-XXXXXX"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#C9DAFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    House / Road / Flat Address (Private)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={240}
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="House 18, Road 71, Gulshan-2"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Family Panel Viewer Emails (Optional, comma-separated)
                </label>
                <input
                  type="text"
                  value={familyEmailsInput}
                  onChange={(e) => setFamilyEmailsInput(e.target.value)}
                  placeholder="sister@gmail.com, brother.uk@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#C9DAFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Added family members can log in with Google to view live hourly updates and
                  end-of-day medical reports.
                </p>
              </div>

              {formError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {formError}
                </p>
              )}

              {submittedRequestId && (
                <div className="text-xs text-[#0B1F52] bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl px-4 py-3 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1E50C8] shrink-0" />
                  <span>
                    Care request submitted (<span className="font-mono">{submittedRequestId}</span>).
                    Verified nurses and caregivers can now apply below, and our agency team will
                    coordinate dispatch.
                  </span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500">
                  {user ? `Signed in as ${user.email}` : 'Google sign-in required to submit request'}
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  {submitting
                    ? 'Submitting...'
                    : user
                    ? 'Submit Care Request'
                    : 'Sign In & Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* 7. Client's Submitted Requests & Worker Selections */}
      {user && (
        <section id="my-requests" className="max-w-[1320px] mx-auto px-6 scroll-mt-24">
          <div className="border-t border-[#DCE6F7] pt-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#0B1F52] tracking-tight">
                  Your Care Requests &amp; Worker Applications
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Review caregivers or nurses who selected your care request and confirm your
                  placement.
                </p>
              </div>
              {actionNotice && (
                <button
                  type="button"
                  onClick={() => onSwitchPanel('family')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  Open Family Monitor
                </button>
              )}
            </div>

            {actionNotice && (
              <div className="mb-6 p-4 bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl text-sm text-[#0B1F52]">
                {actionNotice}
              </div>
            )}

            {myRequests.length === 0 ? (
              <div className="bg-white border border-[#DCE6F7] rounded-2xl p-8 text-center text-sm text-slate-600">
                You have not submitted any care requests yet. Use the form above to request a
                caregiver or nurse.
              </div>
            ) : (
              <div className="space-y-4">
                {myRequests.map((req) => {
                  const apps = applicationsByReq[req.id] || [];
                  return (
                    <div
                      key={req.id}
                      className="bg-white border border-[#DCE6F7] rounded-2xl p-6 space-y-4 shadow-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-[#1E50C8]">
                              {PATIENT_CATEGORY_LABELS[req.patientCategory]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{req.patientAgeLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{req.cityArea}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{formatRequestPrice(req)}</span>
                          </div>
                          <RequestPlanDetails req={req} className="mt-2" />
                          <p className="text-sm text-slate-800 mt-1.5">{req.careNeeds}</p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-semibold text-[#0B1F52] px-2.5 py-1 bg-[#EBF2FF] border border-[#C9DAFB] rounded-lg">
                            {req.status === 'open'
                              ? 'Open for Workers'
                              : REQUEST_STATUS_LABELS[req.status]}
                          </span>
                          {(req.status === 'open' || req.status === 'pending_approval') && (
                            <button
                              type="button"
                              onClick={() => cancelCareRequest(req.id)}
                              className="text-xs text-red-700 hover:underline"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      {req.status === 'pending_approval' && (
                        <div className="pt-4 border-t border-[#E6EEFA] text-xs text-slate-700 space-y-1">
                          <p>
                            You chose{' '}
                            <span className="font-semibold text-[#0B1F52]">
                              {apps.find((a) => a.workerUid === req.assignedWorkerId)?.workerName ||
                                'a verified worker'}
                            </span>{' '}
                            for {req.patientName || 'your family member'}.
                          </p>
                          <p className="text-slate-500">
                            Carepoint's care team will call you to confirm, then the care starts and
                            live updates appear in the Family Monitor.
                          </p>
                        </div>
                      )}

                      {req.status === 'open' && (
                        <div className="pt-4 border-t border-[#E6EEFA]">
                          <p className="text-xs font-semibold text-slate-700 mb-3">
                            Verified Workers Interested in This Care Choice ({apps.length})
                          </p>
                          {apps.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Waiting for verified nurses or caregivers to apply, or for Super Admin
                              dispatch.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input
                                  type="text"
                                  value={patientNameMap[req.id] || ''}
                                  onChange={(e) =>
                                    setPatientNameMap((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Patient full name (for Family Monitor)"
                                  className="px-3 py-2 text-xs border border-[#C9DAFB] rounded-lg"
                                />
                                <input
                                  type="text"
                                  value={doctorContactMap[req.id] || ''}
                                  onChange={(e) =>
                                    setDoctorContactMap((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Attending doctor name & phone (optional)"
                                  className="px-3 py-2 text-xs border border-[#C9DAFB] rounded-lg"
                                />
                              </div>

                              {apps.map((app) => (
                                <div
                                  key={app.id}
                                  className="p-4 bg-[#F5F8FE] border border-[#DCE6F7] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                >
                                  <div>
                                    <p className="text-sm font-semibold text-[#0B1F52]">
                                      {app.workerName}
                                      <span className="text-xs font-normal text-slate-500 ml-2">
                                        {app.workerType === 'nurse'
                                          ? 'Registered Nurse'
                                          : 'Trained Caregiver'}{' '}
                                        ·{' '}
                                        <span className="font-mono tabular-nums">
                                          ৳{app.proposedRateBdt.toLocaleString()}/shift
                                        </span>
                                      </span>
                                    </p>
                                    <p className="text-xs text-slate-600 mt-1">{app.pitchNote}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleAcceptApplication(req, app)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    Choose This Worker
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 7B. Media & Care Stories Gallery */}
      <section id="media-section" className="max-w-[1320px] mx-auto px-6 scroll-mt-24">
        <div className="border-t border-[#DCE6F7] pt-14 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#1E50C8] mb-1.5">Media</p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F52] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Carepoint Care &amp; Platform Highlights
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Moments from home nursing visits, elder companionship, child supervision, and family
              health reporting across Bangladesh.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: 'Registered Home Nursing',
                subtitle: 'Hospital-grade post-surgery dressing, IV & vitals tracking at home',
                image: '/src/assets/images/hero_dhaka_caregiver_1796162047139.jpg',
              },
              {
                title: 'AI Parent Doctor Preview',
                subtitle: 'Post-onboarding daily care & Bangladeshi meal guidance in Family Monitor',
                image: '/src/assets/images/ai_doctor_showcase_1796165395273.jpg',
              },
              {
                title: 'Elder Parent Companionship',
                subtitle: 'Respectful mobility support, meals, and blood pressure monitoring',
                image: '/src/assets/images/service_elder_care_1796162047226.jpg',
              },
              {
                title: 'Child & Infant Support',
                subtitle: 'Trained pediatric caregivers for feeding schedules and safe play',
                image: '/src/assets/images/service_child_care_1796162048242.jpg',
              },
            ].map((item) => (
              <article
                key={item.title}
                className="group bg-white border border-[#DCE6F7] rounded-2xl overflow-hidden flex flex-col shadow-xs"
              >
                <div className="aspect-[4/3] bg-[#EBF2FF] overflow-hidden">
                  <ResilientImage
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    fallbackTitle={item.title}
                  />
                </div>
                <div className="p-4 space-y-1">
                  <h3 className="font-display text-sm font-bold text-[#0B1F52]">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.subtitle}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Frequently Asked Questions */}
      <section ref={faqSectionRef} className="max-w-[1320px] mx-auto px-6">
        <div className="border-t border-[#DCE6F7] pt-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-xs font-semibold text-[#1E50C8]">Common Questions</p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F52] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Answers for Families &amp; Care Staff
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Learn how vetting, privacy isolation, and hourly reporting operate across Dhaka and
              nationwide.
            </p>
          </div>

          <div className="lg:col-span-8 bg-white border border-[#DCE6F7] rounded-3xl divide-y divide-[#E6EEFA] overflow-hidden shadow-xs">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="px-6 sm:px-7 py-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm sm:text-base font-semibold text-[#0B1F52]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#1E50C8] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="text-sm text-slate-600 leading-relaxed mt-3 pr-6">{item.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Deep Royal-Navy Closing Call to Action Banner */}
      <section className="max-w-[1320px] mx-auto px-6">
        <div className="bg-royal-showcase text-white rounded-3xl p-9 sm:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8 border border-[#1E3B7E] shadow-[0_24px_56px_-24px_rgba(11,31,82,0.38)]">
          <div className="max-w-2xl space-y-3">
            <span className="inline-block px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-sky-200">
              Carepoint Home Platform
            </span>
            <h2
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Care at Your Fingertips for Parents &amp; Children
            </h2>
            <p className="text-sm text-blue-100/85 leading-relaxed max-w-[54ch]">
              Book verified caregivers, track hour-by-hour vitals, and stay connected with your
              loved ones anywhere in Bangladesh or abroad.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => jumpToRequestForm()}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0B1F52] bg-white hover:bg-[#EBF2FF] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-sm"
            >
              Request Caregiver Now
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSwitchPanel('worker')}
              className="px-6 py-3.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Join as Nurse or Caregiver
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

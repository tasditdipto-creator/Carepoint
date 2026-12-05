import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Home,
  Lock,
  MapPin,
  MessageSquareText,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  CAREGIVER_PREFERENCE_OPTIONS,
  EVERY_PLAN_INCLUDES,
  PLAN_DURATION_OPTIONS,
  TIME_OF_DAY_OPTIONS,
  TimeOfDay,
  getServiceBySlug,
} from '../data/services';
import {
  BANGLADESH_AREAS,
  CAREGIVER_PREFERENCE_LABELS,
  CaregiverPreference,
  PLAN_DURATION_LABELS,
  PlanDuration,
  WorkerProfile,
} from '../types/care';
import { createCareRequest, subscribeVerifiedWorkers } from '../services/careService';
import { friendlyErrorMessage } from '../firebase';
import { dhakaDateIso } from '../lib/time';
import { NotFoundPage } from './NotFoundPage';

type Step = 1 | 2 | 3 | 'sent';

const STEPS: { id: 1 | 2 | 3; label: string }[] = [
  { id: 1, label: 'Your Needs' },
  { id: 2, label: 'Schedule' },
  { id: 3, label: 'Review' },
];

interface BookingWizardProps {
  user: User | null;
  onSignIn: () => void;
}

/** /services/:slug/book — 3-step booking form that ends with the family's care plan. */
export const BookingWizard: React.FC<BookingWizardProps> = ({ user, onSignIn }) => {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const service = getServiceBySlug(slug);
  const topRef = useRef<HTMLDivElement>(null);

  const preselectedType = searchParams.get('type') ?? '';
  const today = dhakaDateIso();

  const [step, setStep] = useState<Step>(1);
  const [who, setWho] = useState('');
  const [careTypeId, setCareTypeId] = useState(
    service?.careTypes.some((c) => c.id === preselectedType) ? preselectedType : ''
  );
  const [duration, setDuration] = useState<PlanDuration | ''>('');
  const [area, setArea] = useState('');
  const [address, setAddress] = useState('');
  const [instructions, setInstructions] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | ''>('');
  const [preference, setPreference] = useState<CaregiverPreference>('any');
  const [patientAge, setPatientAge] = useState('');
  const [name, setName] = useState(user?.displayName ?? '');
  const [phone, setPhone] = useState('');
  const [familyEmails, setFamilyEmails] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);

  useEffect(() => {
    if (service) document.title = `Book ${service.name} — Carepoint`;
  }, [service]);

  useEffect(() => {
    if (user?.displayName && !name) setName(user.displayName);
  }, [user, name]);

  // Verified caregivers, to show who serves the family's area after the request is sent.
  useEffect(() => {
    if (step !== 'sent') return;
    return subscribeVerifiedWorkers(setWorkers);
  }, [step]);

  const careType = service?.careTypes.find((c) => c.id === careTypeId);
  const whoLabel = service?.whoOptions.find((w) => w.id === who)?.label ?? '';

  const matchingWorkers = useMemo(() => {
    if (!careType) return [];
    return workers.filter(
      (w) =>
        w.availableForWork &&
        w.serviceAreas.includes(area) &&
        (careType.workerType === 'either' || w.workerType === careType.workerType)
    );
  }, [workers, area, careType]);

  if (!service) return <NotFoundPage />;

  const goTo = (next: Step) => {
    setStep(next);
    setErrors({});
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    if (!who) e.who = 'Please choose who needs care.';
    if (!careTypeId) e.careType = 'Please choose the type of care.';
    if (!duration) e.duration = 'Please choose how long you need the service.';
    if (!area) e.area = 'Please choose your area.';
    if (address.trim().length < 4) e.address = 'Please enter the house and road.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e: Record<string, string> = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || startDate < today) {
      e.startDate = 'Please choose today or a later date.';
    }
    if (careType?.asksTimeOfDay && !timeOfDay) e.timeOfDay = 'Please choose a time of day.';
    if (patientAge && !(Number(patientAge) >= 0 && Number(patientAge) <= 120)) {
      e.patientAge = 'Please enter an age between 0 and 120.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const emailList = familyEmails
    .split(/[\s,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

  const validateStep3 = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Please enter your name.';
    if (phone.replace(/[^\d+]/g, '').length < 6) e.phone = 'Please enter a phone number we can call.';
    if (emailList.length > 6) e.familyEmails = 'You can add up to 6 family members.';
    else if (emailList.some((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) {
      e.familyEmails = 'One of the emails looks wrong. Separate emails with commas.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const timeLabel = TIME_OF_DAY_OPTIONS.find((t) => t.id === timeOfDay)?.label ?? '';

  const handleSubmit = async () => {
    if (!validateStep3() || !careType || !duration) return;
    if (!user) {
      onSignIn();
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    const notes = [
      careType.name,
      `${PLAN_DURATION_LABELS[duration]} plan`,
      careType.asksTimeOfDay && timeLabel ? `Preferred time: ${timeLabel}` : '',
      preference !== 'any' ? `Prefers a ${preference} caregiver` : '',
      instructions.trim() ? `Notes: ${instructions.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    try {
      await createCareRequest({
        clientUid: user.uid,
        clientFirstName: name.trim().split(/\s+/)[0] || 'Client',
        patientCategory: service.category,
        patientAgeLabel: `${whoLabel}${patientAge ? `, ${patientAge} yrs` : ''}`.slice(0, 40),
        careNeeds: notes.slice(0, 500),
        requiredWorkerType: careType.workerType,
        cityArea: area,
        shiftType: careType.shiftType,
        budgetBdt: 0, // price confirmed by Carepoint on a call
        preferredWorkerId: '',
        contactPhone: phone.trim(),
        streetAddress: address.trim(),
        familyEmails: emailList,
        careType: careType.id,
        planDuration: duration,
        startDate,
        caregiverPreference: preference,
      });
      goTo('sent');
    } catch (err) {
      setSubmitError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const formattedStart = startDate
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(`${startDate}T00:00:00Z`)
      )
    : '';

  return (
    <div ref={topRef} className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 scroll-mt-24">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-600">
        <Link to="/" className="inline-flex items-center gap-1 hover:text-[#0B1F52]">
          <Home className="w-3.5 h-3.5" />
          <span className="sr-only sm:not-sr-only">Home</span>
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link to={`/services/${service.slug}`} className="hover:text-[#0B1F52]">
          {service.name}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-[#0B1F52] font-medium">Book</span>
      </nav>

      <div className="space-y-2">
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EBF2FF] border border-[#C9DAFB] text-xs font-semibold text-[#0B1F52]">
          <Users className="w-4 h-4 text-[#1E50C8]" />
          {service.name}
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1F52] tracking-tight">
          {step === 'sent' ? 'Request sent' : step === 3 ? 'Your care plan' : 'Tell us about your needs'}
        </h1>
        {step !== 'sent' && (
          <p className="text-sm text-slate-600">
            {step === 3
              ? "Here's what you'll get. Check the details, then send your request."
              : 'Answer a few questions to help us find the right caregiver for you.'}
          </p>
        )}
      </div>

      <div className="bg-white border border-[#DCE6F7] rounded-3xl shadow-[0_24px_56px_-32px_rgba(11,31,82,0.25)] p-5 sm:p-8">
        {step !== 'sent' && <Stepper current={step} />}

        {/* ── STEP 1: Your needs ───────────────────────────── */}
        {step === 1 && (
          <div className="space-y-8 mt-8">
            <Question
              icon={Users}
              title="Who needs care?"
              hint="Select the person who will receive care"
              error={errors.who}
            >
              <PillGroup
                label="Who needs care"
                options={service.whoOptions.map((w) => ({ id: w.id, label: w.label }))}
                value={who}
                onChange={setWho}
              />
            </Question>

            <Question
              icon={ClipboardList}
              title="What type of care do you need?"
              hint="Choose the service type"
              error={errors.careType}
            >
              <div role="radiogroup" aria-label="Type of care" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {service.careTypes.map((type) => {
                  const selected = careTypeId === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCareTypeId(type.id)}
                      className={`relative text-left rounded-2xl border-2 overflow-hidden transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E50C8] ${
                        selected
                          ? 'border-[#0B1F52] shadow-md'
                          : 'border-[#DCE6F7] hover:border-[#C9DAFB]'
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#0B1F52] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <span className="h-20 bg-gradient-to-br from-[#EBF2FF] to-[#F7FAFF] flex items-center justify-center">
                        <type.icon className="w-8 h-8 text-[#1E50C8]" strokeWidth={1.6} />
                      </span>
                      <span className="block p-3 text-center">
                        <span className="block text-sm font-semibold text-[#0B1F52] leading-tight">
                          {type.name}
                        </span>
                        <span className="block text-[11px] text-slate-500 mt-1">{type.short}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {careType && (
                <p className="text-xs text-slate-600 mt-3">{careType.description}</p>
              )}
            </Question>

            <Question
              icon={Clock}
              title="How long do you need the service?"
              error={errors.duration}
            >
              <PillGroup
                label="How long"
                options={PLAN_DURATION_OPTIONS.map((d) => ({ id: d.id, label: d.label }))}
                value={duration}
                onChange={(v) => setDuration(v as PlanDuration)}
                stretch
              />
            </Question>

            <Question icon={MapPin} title="Your Location" error={errors.area || errors.address}>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <label className="sm:col-span-2 block">
                  <span className="sr-only">Area</span>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl bg-white text-[#0B1F52]"
                  >
                    <option value="">Choose your area</option>
                    {BANGLADESH_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sm:col-span-3 block">
                  <span className="sr-only">House and road</span>
                  <input
                    type="text"
                    value={address}
                    maxLength={240}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House, road and block"
                    autoComplete="street-address"
                    className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl"
                  />
                </label>
              </div>
              <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1.5">
                <Lock className="w-3 h-3" />
                Only you, Carepoint&apos;s care team and the assigned caregiver can see your address.
              </p>
            </Question>

            <Question icon={MessageSquareText} title="Any special instructions?">
              <textarea
                value={instructions}
                maxLength={300}
                onChange={(e) => setInstructions(e.target.value)}
                rows={3}
                placeholder="Tell us about any specific needs (conditions, medicines, diet, language…)"
                className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl resize-y"
              />
            </Question>

            <NavButtons
              backTo={`/services/${service.slug}`}
              nextLabel="Continue"
              onNext={() => validateStep1() && goTo(2)}
            />
          </div>
        )}

        {/* ── STEP 2: Schedule ─────────────────────────────── */}
        {step === 2 && careType && (
          <div className="space-y-8 mt-8">
            <Question icon={CalendarDays} title="When should care start?" error={errors.startDate}>
              <input
                type="date"
                value={startDate}
                min={today}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3.5 py-3 text-sm border border-slate-300 rounded-xl bg-white"
                aria-label="Start date"
              />
            </Question>

            {careType.asksTimeOfDay && (
              <Question
                icon={Clock}
                title="Preferred time of day"
                hint={`${careType.name} is usually a few hours a day`}
                error={errors.timeOfDay}
              >
                <PillGroup
                  label="Time of day"
                  options={TIME_OF_DAY_OPTIONS.map((t) => ({ id: t.id, label: t.label }))}
                  value={timeOfDay}
                  onChange={(v) => setTimeOfDay(v as TimeOfDay)}
                  stretch
                />
              </Question>
            )}

            <Question
              icon={Users}
              title="Caregiver preference"
              hint="We'll try our best to match it"
            >
              <PillGroup
                label="Caregiver preference"
                options={CAREGIVER_PREFERENCE_OPTIONS.map((p) => ({ id: p.id, label: p.label }))}
                value={preference}
                onChange={(v) => setPreference(v as CaregiverPreference)}
              />
            </Question>

            <Question
              icon={ClipboardList}
              title="Age of the person who needs care"
              hint="Optional — helps us choose the right caregiver"
              error={errors.patientAge}
            >
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value)}
                placeholder="e.g. 72"
                aria-label="Age in years"
                className="w-32 px-3.5 py-3 text-sm border border-slate-300 rounded-xl"
              />
            </Question>

            <NavButtons
              onBack={() => goTo(1)}
              nextLabel="See my care plan"
              onNext={() => validateStep2() && goTo(3)}
            />
          </div>
        )}

        {/* ── STEP 3: Review — the care plan ──────────────── */}
        {step === 3 && careType && duration && (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-5">
              <div className="rounded-2xl border border-[#C9DAFB] bg-[#F7FAFF] p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <span className="w-12 h-12 rounded-2xl bg-white border border-[#DCE6F7] text-[#1E50C8] flex items-center justify-center shrink-0">
                    <careType.icon className="w-6 h-6" strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#1E50C8]">Your {service.name} plan</p>
                    <h2 className="font-display text-xl font-bold text-[#0B1F52]">{careType.name}</h2>
                    <p className="text-xs text-slate-600 mt-0.5">{careType.description}</p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                  <SummaryRow label="For" value={`${whoLabel}${patientAge ? `, ${patientAge} yrs` : ''}`} />
                  <SummaryRow label="How long" value={PLAN_DURATION_LABELS[duration]} />
                  <SummaryRow label="Starts" value={formattedStart} />
                  {careType.asksTimeOfDay && <SummaryRow label="Time" value={timeLabel} />}
                  <SummaryRow label="Caregiver" value={CAREGIVER_PREFERENCE_LABELS[preference]} />
                  <SummaryRow label="Area" value={area} />
                </dl>
                <div className="flex gap-4 text-xs">
                  <button type="button" onClick={() => goTo(1)} className="text-[#1E50C8] font-semibold hover:underline">
                    Edit needs
                  </button>
                  <button type="button" onClick={() => goTo(2)} className="text-[#1E50C8] font-semibold hover:underline">
                    Edit schedule
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-lg font-bold text-[#0B1F52]">What you&apos;ll get</h3>
                <ul className="space-y-2">
                  {careType.includes.map((item) => (
                    <PlanItem key={item} text={item} />
                  ))}
                </ul>
                <h4 className="text-sm font-semibold text-[#0B1F52] pt-2">With every Carepoint plan</h4>
                <ul className="space-y-2">
                  {[...service.planExtras, ...EVERY_PLAN_INCLUDES].map((item) => (
                    <PlanItem key={item} text={item} muted />
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-semibold">Price</p>
                <p className="text-xs mt-1 leading-relaxed">
                  Carepoint confirms the price with you on a short call before care starts. There is
                  nothing to pay now.
                </p>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <div className="rounded-2xl border border-[#DCE6F7] p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#0B1F52]">Your contact details</h3>
                <Field label="Your name" error={errors.name}>
                  <input
                    type="text"
                    value={name}
                    maxLength={60}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                  />
                </Field>
                <Field label="Phone number (we'll call you)" error={errors.phone}>
                  <input
                    type="tel"
                    value={phone}
                    maxLength={30}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+8801…"
                    autoComplete="tel"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                  />
                </Field>
                <Field
                  label="Family members to share updates with (optional)"
                  hint="Their emails, separated by commas. Up to 6, including family abroad."
                  error={errors.familyEmails}
                >
                  <input
                    type="text"
                    value={familyEmails}
                    onChange={(e) => setFamilyEmails(e.target.value)}
                    placeholder="sister@gmail.com, brother@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                  />
                </Field>

                {submitError && (
                  <p role="alert" className="text-xs text-red-700">
                    {submitError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-60 rounded-full transition-colors"
                >
                  {submitting ? 'Sending…' : user ? 'Send my request' : 'Sign in with Google to send'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </button>
                {!user && (
                  <p className="text-[11px] text-slate-500 text-center">
                    Your answers stay here while you sign in.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => goTo(2)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F52] hover:underline"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            </div>
          </div>
        )}

        {/* ── Sent ─────────────────────────────────────────── */}
        {step === 'sent' && careType && (
          <div className="space-y-7">
            <div className="flex items-start gap-4">
              <span className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-7 h-7" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-[#0B1F52]">
                  Thank you{name ? `, ${name.trim().split(/\s+/)[0]}` : ''}! Your {careType.name} request is in.
                </h2>
                <p className="text-sm text-slate-600 mt-1">Here&apos;s what happens next:</p>
              </div>
            </div>
            <ol className="space-y-3">
              {[
                { icon: Phone, text: `Carepoint's care team calls you on ${phone.trim()} to confirm your plan and the price.` },
                { icon: Users, text: `Verified caregivers who work in ${area} can apply. You choose who you like, or we choose for you.` },
                { icon: ShieldCheck, text: 'Carepoint confirms, care starts, and hourly updates appear in the Family Monitor.' },
              ].map((s, i) => (
                <li key={s.text} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="w-7 h-7 rounded-full bg-[#0B1F52] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="pt-1">{s.text}</span>
                </li>
              ))}
            </ol>

            <div className="rounded-2xl border border-[#DCE6F7] p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0B1F52]">
                Verified {careType.workerType === 'nurse' ? 'nurses' : 'caregivers'} in {area}
              </h3>
              {matchingWorkers.length === 0 ? (
                <p className="text-sm text-slate-600">
                  We&apos;ll find the right person for you. Our team matches caregivers from nearby
                  areas when needed.
                </p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {matchingWorkers.slice(0, 3).map((w) => {
                    const [first, ...rest] = w.fullName.trim().split(/\s+/);
                    const shortName = rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
                    return (
                      <li key={w.id} className="rounded-xl bg-[#F7FAFF] border border-[#DCE6F7] p-3">
                        <p className="text-sm font-semibold text-[#0B1F52] flex items-center gap-1.5">
                          {shortName}
                          <BadgeCheck className="w-4 h-4 text-[#1E50C8]" aria-label="Verified" />
                        </p>
                        <p className="text-xs text-slate-600 capitalize">{w.workerType}</p>
                        <p className="text-xs text-slate-500 mt-1">
                          {w.experienceYears} yrs · {w.specialty}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
              {matchingWorkers.length > 3 && (
                <p className="text-xs text-slate-500">
                  and {matchingWorkers.length - 3} more in your area.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/#my-requests"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-full"
              >
                See my requests
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={`/services/${service.slug}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0B1F52] bg-white border border-[#DCE6F7] hover:border-[#1E50C8] rounded-full"
              >
                Back to {service.name}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Small building blocks ───────────────────────────────── */

const Stepper: React.FC<{ current: 1 | 2 | 3 }> = ({ current }) => (
  <ol className="flex items-start" aria-label="Booking steps">
    {STEPS.map((s, i) => {
      const done = s.id < current;
      const active = s.id === current;
      return (
        <li key={s.id} className="flex-1 flex flex-col items-center relative">
          {i > 0 && (
            <span
              aria-hidden="true"
              className={`absolute top-4 right-1/2 w-full h-0.5 -z-0 ${
                s.id <= current ? 'bg-[#0B1F52]' : 'bg-[#DCE6F7]'
              }`}
            />
          )}
          <span
            aria-current={active ? 'step' : undefined}
            className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
              done || active
                ? 'bg-[#0B1F52] text-white'
                : 'bg-white border-2 border-[#DCE6F7] text-slate-500'
            }`}
          >
            {done ? <Check className="w-4 h-4" /> : s.id}
          </span>
          <span
            className={`mt-2 text-xs sm:text-sm ${
              active ? 'font-semibold text-[#0B1F52]' : 'text-slate-500'
            }`}
          >
            {s.label}
          </span>
        </li>
      );
    })}
  </ol>
);

const Question: React.FC<{
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, hint, error, children }) => (
  <fieldset className="flex items-start gap-4">
    <span className="hidden sm:flex w-10 h-10 rounded-xl text-[#0B1F52] items-center justify-center shrink-0">
      <Icon className="w-6 h-6" strokeWidth={1.6} />
    </span>
    <div className="flex-1 min-w-0 space-y-3">
      <div>
        <legend className="font-display text-base sm:text-lg font-bold text-[#0B1F52]">{title}</legend>
        {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
      </div>
      {children}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  </fieldset>
);

const PillGroup: React.FC<{
  label: string;
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  stretch?: boolean;
}> = ({ label, options, value, onChange, stretch }) => (
  <div
    role="radiogroup"
    aria-label={label}
    className={stretch ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5' : 'flex flex-wrap gap-2.5'}
  >
    {options.map((o) => {
      const selected = value === o.id;
      return (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => onChange(o.id)}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E50C8] ${
            selected
              ? 'bg-[#0B1F52] border-[#0B1F52] text-white'
              : 'bg-white border-slate-300 text-[#0B1F52] hover:border-[#1E50C8]'
          }`}
        >
          {o.label}
          {selected && <Check className="w-4 h-4" />}
        </button>
      );
    })}
  </div>
);

const NavButtons: React.FC<{
  backTo?: string;
  onBack?: () => void;
  nextLabel: string;
  onNext: () => void;
}> = ({ backTo, onBack, nextLabel, onNext }) => (
  <div className="flex items-center justify-between pt-2">
    {backTo ? (
      <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F52] hover:underline">
        <ArrowLeft className="w-4 h-4" />
        Back
      </Link>
    ) : (
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F52] hover:underline">
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>
    )}
    <button
      type="button"
      onClick={onNext}
      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-full transition-colors"
    >
      {nextLabel}
      <ArrowRight className="w-4 h-4" />
    </button>
  </div>
);

const SummaryRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <dt className="text-[11px] text-slate-500">{label}</dt>
    <dd className="font-medium text-[#0B1F52]">{value || '—'}</dd>
  </div>
);

const PlanItem: React.FC<{ text: string; muted?: boolean }> = ({ text, muted }) => (
  <li className="flex items-start gap-2.5 text-sm">
    <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${muted ? 'text-slate-400' : 'text-[#1E50C8]'}`} />
    <span className={muted ? 'text-slate-600' : 'text-[#0B1F52]'}>{text}</span>
  </li>
);

const Field: React.FC<{ label: string; hint?: string; error?: string; children: React.ReactNode }> = ({
  label,
  hint,
  error,
  children,
}) => (
  <label className="block space-y-1.5">
    <span className="text-xs font-semibold text-[#0B1F52]">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
    {error && (
      <span role="alert" className="block text-xs text-red-700">
        {error}
      </span>
    )}
  </label>
);

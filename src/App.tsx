import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const QUICK_ADD_OPTIONS = [100, 250, 500, 1000] as const;
const ACTIVITY_LEVELS = ['low', 'medium', 'high'] as const;
const WEEKDAY_LABELS = [
  'sun',
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
] as const;
const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const SHARED_TRACKING_CHART_MARGIN = {
  top: 10,
  right: 12,
  left: 28,
  bottom: 6,
} as const;
const SHARED_TRACKING_Y_DOMAIN: [number, number] = [0, 5];
const SHARED_TRACKING_Y_TICKS = [0, 1, 2, 3, 4, 5] as const;
const SHARED_TRACKING_X_PADDING = { left: 18, right: 6 } as const;
const SHARED_TRACKING_Y_AXIS_WIDTH = 42;

const DRINK_TRIVIA_BANK: Record<string, string[]> = {
  water: [
    'Starting hydration early usually makes the rest of the day feel easier to pace.',
    'Keeping water visible often changes intake more than increasing bottle size does.',
    'Frequent small sips are usually easier to maintain than waiting for thirst cues.',
  ],
  'black-coffee': [
    'Black coffee still contributes to total fluid intake for most people.',
    'Pairing coffee with water often smooths morning hydration habits.',
  ],
  'regular-coffee': [
    'Milk-based coffee drinks add more fluid than many people assume.',
    'Regular coffee is often finished faster than tea because the ritual is shorter.',
  ],
  tea: [
    'Tea often slows drinking pace, which can make intake feel more steady.',
    'Warm tea can still feel refreshing because the sipping rhythm is slower.',
  ],
  juice: [
    'Juice is often consumed quickly because flavor tends to drive sip size.',
    'Cold juice often tastes sharper because acidity stands out more.',
  ],
  custom: [
    'Simple labels work better than multiple nearly identical custom names.',
    'One realistic serving size removes friction every time you track a custom drink.',
  ],
};

type Drink = {
  id: string;
  name: string;
  defaultAmount: number;
  emoji: string;
};

type HistoryEntry = {
  label: string;
  amount: number;
  timestamp: string;
};

type TabKey = 'tracker' | 'reminders' | 'drinks' | 'insights';
type TrackerView = 'days' | 'weeks' | 'months';

type BasicProps = {
  children: React.ReactNode;
  className?: string;
};

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline';
};

type ProgressProps = {
  value: number;
  className?: string;
};

const BASE_DRINKS: Drink[] = [
  { id: 'water', name: 'Water', defaultAmount: 250, emoji: '💧' },
  { id: 'black-coffee', name: 'Black Coffee', defaultAmount: 200, emoji: '☕' },
  {
    id: 'regular-coffee',
    name: 'Regular Coffee',
    defaultAmount: 250,
    emoji: '🥛',
  },
  { id: 'tea', name: 'Tea', defaultAmount: 180, emoji: '🍵' },
  { id: 'juice', name: 'Juice', defaultAmount: 300, emoji: '🧃' },
];

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

function Card({ children, className = '' }: BasicProps) {
  return (
    <div className={cn('rounded-3xl bg-white', className)}>{children}</div>
  );
}

function CardContent({ children, className = '' }: BasicProps) {
  return <div className={className}>{children}</div>;
}

function Button({
  children,
  className = '',
  variant = 'default',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center border text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-sky-300 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'default'
          ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props;
  return (
    <input
      {...rest}
      className={cn(
        'h-10 w-full border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-300 focus:ring-2 focus:ring-sky-100',
        className
      )}
    />
  );
}

function Progress({ value, className = '' }: ProgressProps) {
  const safeValue = Math.max(0, Math.min(value, 100));
  return (
    <div
      className={cn(
        'w-full overflow-hidden rounded-full bg-slate-200',
        className
      )}
    >
      <div
        className="h-full rounded-full bg-sky-500 transition-all duration-500"
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

function formatAmountLabel(amount: number) {
  return amount === 1000 ? '1 litre' : `${amount} ml`;
}

function calculateProgress(consumed: number, goal: number) {
  if (!Number.isFinite(consumed) || !Number.isFinite(goal) || goal <= 0)
    return 0;
  return Math.min(Math.max((consumed / goal) * 100, 0), 100);
}

function calculateBottleFillHeight(progress: number, consumed: number) {
  const safeProgress = Math.min(Math.max(progress, 0), 100);
  return `${Math.max(safeProgress, consumed > 0 ? 6 : 0)}%`;
}

function calculateRecommendedTarget(
  sex: string,
  weightKg: number,
  activityLevel: string,
  temperatureC: number
) {
  if (
    !Number.isFinite(weightKg) ||
    weightKg <= 0 ||
    !Number.isFinite(temperatureC)
  )
    return 0;
  const baseMultiplier = sex === 'male' ? 35 : sex === 'female' ? 31 : 33;
  const activityBonus =
    activityLevel === 'high' ? 900 : activityLevel === 'medium' ? 500 : 250;
  const temperatureBonus = Math.max(temperatureC - 20, 0) * 35;
  return Math.round(
    weightKg * baseMultiplier + activityBonus + temperatureBonus
  );
}

function getNextTrivia(drinkId: string, currentTrivia?: string) {
  const pool = DRINK_TRIVIA_BANK[drinkId] ?? DRINK_TRIVIA_BANK.custom;
  if (pool.length === 1) return pool[0];
  const options = currentTrivia
    ? pool.filter((item) => item !== currentTrivia)
    : pool;
  return options[Math.floor(Math.random() * options.length)] ?? pool[0];
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function formatDateKey(date: Date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildWeeklyChartData(history: HistoryEntry[], today: Date) {
  const todayStart = startOfDay(today);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(todayStart, index - 6);
    const key = formatDateKey(date);
    const intakeLitres =
      history
        .filter((item) => formatDateKey(new Date(item.timestamp)) === key)
        .reduce((sum, item) => sum + item.amount, 0) / 1000;

    return {
      day: WEEKDAY_LABELS[date.getDay()],
      intake: intakeLitres > 0 ? Number(intakeLitres.toFixed(2)) : null,
      dateKey: key,
    };
  });
}

function getWeekStart(date: Date) {
  const base = startOfDay(date);
  const mondayOffset = (base.getDay() + 6) % 7;
  return addDays(base, -mondayOffset);
}

function buildMonthlyCalendar(referenceDate: Date, history: HistoryEntry[]) {
  const todayKey = formatDateKey(startOfDay(new Date()));
  const daysInMonth = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + 1,
    0
  ).getDate();
  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const cellDate = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      day
    );
    const cellKey = formatDateKey(cellDate);
    const filled = history.some(
      (item) => formatDateKey(new Date(item.timestamp)) === cellKey
    );
    const isFuture = cellKey > todayKey;
    return { day, date: cellDate, filled, isFuture };
  });
}

function buildWeeklyBarData(history: HistoryEntry[], today: Date) {
  const currentWeekStart = getWeekStart(today);
  return Array.from({ length: 4 }, (_, index) => {
    const weekStart = addDays(currentWeekStart, -(3 - index) * 7);
    const weekEnd = addDays(weekStart, 6);
    const grouped = new Map<string, number>();

    history.forEach((item) => {
      const d = startOfDay(new Date(item.timestamp));
      if (d >= weekStart && d <= weekEnd) {
        const key = formatDateKey(d);
        grouped.set(key, (grouped.get(key) ?? 0) + item.amount);
      }
    });

    const values = Array.from(grouped.values());
    const litres = Number(
      (values.reduce((sum, value) => sum + value, 0) / 1000).toFixed(2)
    );
    const average = grouped.size
      ? Number(
          (
            values.reduce((sum, value) => sum + value, 0) /
            grouped.size /
            1000
          ).toFixed(2)
        )
      : 0;

    return { label: `w${index + 1}`, litres, average };
  });
}

function buildMonthlyLineData(
  history: HistoryEntry[],
  today: Date,
  goal: number
) {
  return Array.from({ length: 4 }, (_, index) => {
    const monthDate = new Date(
      today.getFullYear(),
      today.getMonth() - (3 - index),
      1
    );
    const monthStart = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth(),
      1
    );
    const monthEnd = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth() + 1,
      0
    );
    const grouped = new Map<string, number>();

    history.forEach((item) => {
      const d = startOfDay(new Date(item.timestamp));
      if (d >= monthStart && d <= monthEnd) {
        const key = formatDateKey(d);
        grouped.set(key, (grouped.get(key) ?? 0) + item.amount);
      }
    });

    const values = Array.from(grouped.values());
    const reached = values.filter((value) => value >= goal).length;
    const half = values.filter((value) => value >= goal * 0.5).length;
    const active = grouped.size;
    const litres = Number(
      (values.reduce((sum, value) => sum + value, 0) / 1000).toFixed(2)
    );
    const averagePerDay = active
      ? Number(
          (
            values.reduce((sum, value) => sum + value, 0) /
            active /
            1000
          ).toFixed(2)
        )
      : 0;

    return {
      label: MONTH_LABELS[monthDate.getMonth()],
      reached,
      half,
      active,
      litres,
      averagePerDay,
    };
  });
}

function assertTest(condition: boolean, label: string) {
  if (!condition) throw new Error(`Self-test failed: ${label}`);
}

function runSelfTests() {
  const monday = new Date('2026-03-02T12:00:00.000Z');
  const weekly = buildWeeklyChartData(
    [{ label: 'Water', amount: 2000, timestamp: monday.toISOString() }],
    monday
  );
  const weeklyBars = buildWeeklyBarData(
    [{ label: 'Water', amount: 3000, timestamp: monday.toISOString() }],
    monday
  );
  const monthlyBars = buildMonthlyLineData(
    [{ label: 'Water', amount: 2500, timestamp: monday.toISOString() }],
    monday,
    2500
  );
  const waterTrivia = getNextTrivia('water');
  const alternateTrivia = getNextTrivia('water', waterTrivia);
  const calendar = buildMonthlyCalendar(monday, [
    { label: 'Water', amount: 2500, timestamp: monday.toISOString() },
  ]);

  assertTest(formatAmountLabel(1000) === '1 litre', 'formats litres');
  assertTest(formatAmountLabel(250) === '250 ml', 'formats ml');
  assertTest(calculateProgress(3000, 2500) === 100, 'caps progress at 100');
  assertTest(calculateProgress(300, 0) === 0, 'invalid goal returns zero');
  assertTest(
    calculateBottleFillHeight(1, 100) === '6%',
    'minimum visible fill is applied'
  );
  assertTest(
    calculateBottleFillHeight(75, 1000) === '75%',
    'fill follows progress'
  );
  assertTest(
    calculateBottleFillHeight(0, 0) === '0%',
    'empty bottle stays empty'
  );
  assertTest(
    calculateRecommendedTarget('male', 70, 'medium', 25) > 0,
    'recommended target computes'
  );
  assertTest(
    calculateRecommendedTarget('female', -1, 'low', 20) === 0,
    'invalid weight returns zero'
  );
  assertTest(Boolean(waterTrivia), 'trivia resolves');
  assertTest(Boolean(alternateTrivia), 'alternate trivia resolves');
  assertTest(weekly.length === 7, 'weekly chart has seven points');
  assertTest(
    weekly[6].day === 'mon',
    'weekly last point matches current weekday'
  );
  assertTest(weekly[6].intake === 2, 'weekly intake sums correctly');
  assertTest(weeklyBars.length === 4, 'weekly bars have four weeks');
  assertTest(
    typeof weeklyBars[0].average === 'number',
    'weekly average resolves'
  );
  assertTest(monthlyBars.length === 4, 'monthly line has four months');
  assertTest(monthlyBars[3].reached === 1, 'monthly reached count resolves');
  assertTest(calendar.length >= 28, 'calendar builds month days');
  assertTest(
    SHARED_TRACKING_CHART_MARGIN.left === 28,
    'shared chart left margin is fixed'
  );
  assertTest(
    SHARED_TRACKING_Y_AXIS_WIDTH === 42,
    'shared y axis width is fixed'
  );
  assertTest(
    SHARED_TRACKING_Y_DOMAIN[0] === 0 && SHARED_TRACKING_Y_DOMAIN[1] === 5,
    'shared y domain is fixed'
  );
  assertTest(
    SHARED_TRACKING_Y_TICKS.join(',') === '0,1,2,3,4,5',
    'shared y ticks include zero to five'
  );
  assertTest(
    typeof calendar[0].isFuture === 'boolean',
    'future calendar dates are flagged'
  );
  assertTest(
    SHARED_TRACKING_X_PADDING.left === 18,
    'shared x padding stays fixed'
  );
}

if (typeof window !== 'undefined') {
  runSelfTests();
}

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-14 rounded-full transition ${
        checked ? 'bg-blue-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition ${
          checked ? 'left-7' : 'left-1'
        }`}
      />
    </button>
  );
}

function FacetedBottle({
  fillHeight,
  onClick,
}: {
  fillHeight: string;
  onClick: () => void;
}) {
  const fillValue = Number.parseFloat(fillHeight) || 0;
  const waterTop = 520 - (496 * fillValue) / 100;

  return (
    <button
      type="button"
      aria-label="Log selected drink"
      onClick={onClick}
      className="group relative h-[540px] w-[240px] cursor-pointer focus:outline-none"
    >
      <svg
        viewBox="0 0 250 560"
        className="h-full w-full drop-shadow-[0_24px_36px_rgba(15,23,42,0.14)]"
      >
        <defs>
          <linearGradient id="bottleShell" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.9)" />
            <stop offset="45%" stopColor="rgba(203,213,225,0.58)" />
            <stop offset="100%" stopColor="rgba(148,163,184,0.42)" />
          </linearGradient>
          <linearGradient id="waterFill" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="rgba(14,165,233,0.92)" />
            <stop offset="55%" stopColor="rgba(56,189,248,0.72)" />
            <stop offset="100%" stopColor="rgba(186,230,253,0.55)" />
          </linearGradient>
          <linearGradient id="facetLight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.78)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
          </linearGradient>
          <clipPath id="bottleClip">
            <path d="M110 24 L140 24 L146 44 L162 72 L154 116 L176 166 L168 228 L188 292 L180 358 L194 430 L172 520 L82 520 L60 428 L76 356 L68 292 L86 228 L76 170 L98 118 L90 72 L104 44 Z" />
          </clipPath>
        </defs>

        <g clipPath="url(#bottleClip)">
          <motion.rect
            x="50"
            width="150"
            initial={false}
            animate={{ y: waterTop, height: (496 * fillValue) / 100 }}
            transition={{ type: 'spring', stiffness: 90, damping: 18 }}
            fill="url(#waterFill)"
          />

          <motion.path
            d="M44 0 C72 12 102 -10 128 0 C154 10 180 -10 210 0 L210 54 L44 54 Z"
            fill="rgba(255,255,255,0.34)"
            initial={false}
            animate={{ y: waterTop + 10, x: [0, 10, 0, -10, 0] }}
            transition={{
              y: { type: 'spring', stiffness: 90, damping: 18 },
              x: {
                duration: 4,
                repeat: Infinity,
                ease: 'easeInOut',
                times: [0, 0.25, 0.5, 0.75, 1],
              },
            }}
          />

          <motion.path
            d="M40 0 C66 10 96 -12 124 0 C152 12 182 -8 212 0 L212 42 L40 42 Z"
            fill="rgba(255,255,255,0.2)"
            initial={false}
            animate={{ y: waterTop + 18, x: [0, -8, 0, 8, 0] }}
            transition={{
              y: { type: 'spring', stiffness: 90, damping: 18 },
              x: {
                duration: 4,
                repeat: Infinity,
                ease: 'easeInOut',
                times: [0, 0.25, 0.5, 0.75, 1],
              },
            }}
          />

          <motion.path
            d="M58 520 L192 520 L184 478 L170 458 L150 436 L162 388 L142 342 L154 298 L132 252 L146 210 L124 160 L136 122 L118 82 L104 52 L102 24 L148 24 L148 54 L164 88 L150 128 L164 170 L150 218 L172 256 L158 304 L176 350 L164 396 L180 444 L194 520 Z"
            initial={false}
            animate={{ opacity: fillValue > 0 ? 0.22 : 0 }}
            fill="rgba(255,255,255,0.3)"
          />
        </g>

        <path
          d="M110 24 L140 24 L146 44 L162 72 L154 116 L176 166 L168 228 L188 292 L180 358 L194 430 L172 520 L82 520 L60 428 L76 356 L68 292 L86 228 L76 170 L98 118 L90 72 L104 44 Z"
          fill="url(#bottleShell)"
          stroke="rgba(148,163,184,0.85)"
          strokeWidth="3"
        />
        <path
          d="M110 24 L140 24 L137 18 L123 18 Z"
          fill="rgba(226,232,240,0.9)"
        />
        <path
          d="M126 24 C132 24 136 28 136 34 C136 40 131 44 125 44 C119 44 114 40 114 34 C114 28 119 24 126 24 Z"
          fill="rgba(241,245,249,0.95)"
        />
        <path
          d="M119 24 C121 31 129 31 131 24"
          stroke="rgba(71,85,105,0.45)"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M104 44 L146 44 L162 72 L154 116 L176 166 L168 228 L188 292 L180 358 L194 430 L172 520"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M104 44 L90 72 L98 118 L76 170 L86 228 L68 292 L76 356 L60 428 L82 520"
          stroke="rgba(71,85,105,0.18)"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M98 118 L154 116 L122 162 L76 170 Z"
          fill="rgba(255,255,255,0.18)"
        />
        <path
          d="M86 228 L168 228 L132 252 L96 280 Z"
          fill="rgba(255,255,255,0.12)"
        />
        <path
          d="M68 292 L132 252 L154 298 L96 336 Z"
          fill="rgba(15,23,42,0.08)"
        />
        <path
          d="M76 356 L154 298 L176 350 L112 392 Z"
          fill="rgba(255,255,255,0.1)"
        />
        <path
          d="M60 428 L112 392 L180 358 L194 430 L172 520 L82 520 Z"
          fill="rgba(15,23,42,0.1)"
        />
        <path d="M102 44 L146 44 L130 88 L90 72 Z" fill="url(#facetLight)" />
      </svg>
    </button>
  );
}

function ReminderBell({
  enabled,
  onClick,
}: {
  enabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={enabled ? 'Disable reminders' : 'Enable reminders'}
      className="relative flex h-24 w-24 items-center justify-center rounded-full bg-blue-100 text-blue-700 transition-colors duration-300"
    >
      <motion.span
        className="absolute inset-0 rounded-full bg-blue-400/35"
        animate={{ scale: [0.75, 1.08, 1.42], opacity: [0.38, 0.16, 0] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
      />
      <motion.span
        className="absolute inset-0 rounded-full bg-blue-400/24"
        animate={{ scale: [0.84, 1.16, 1.56], opacity: [0.32, 0.14, 0] }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: 'easeOut',
          delay: 0.4,
        }}
      />
      <span className="relative z-10 text-3xl text-blue-600">🔔</span>
    </button>
  );
}

export default function WaterTrackingApp() {
  const [activeTab, setActiveTab] = useState<TabKey>('tracker');
  const [goal, setGoal] = useState(2500);
  const [consumed, setConsumed] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [selectedBottleAmount, setSelectedBottleAmount] = useState('250');
  const [availableDrinks, setAvailableDrinks] = useState<Drink[]>(BASE_DRINKS);
  const [enabledDrinkIds, setEnabledDrinkIds] = useState<string[]>([
    'water',
    'black-coffee',
    'tea',
  ]);
  const [activeDrinkId, setActiveDrinkId] = useState('water');
  const [drinkMenuOpen, setDrinkMenuOpen] = useState(false);
  const [customDrinkName, setCustomDrinkName] = useState('');
  const [customDrinkAmount, setCustomDrinkAmount] = useState('250');
  const [selectedDrinkForTrivia, setSelectedDrinkForTrivia] = useState('water');
  const [activeTrivia, setActiveTrivia] = useState(getNextTrivia('water'));
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [trackerView, setTrackerView] = useState<TrackerView>('days');
  const [selectedCalendarDay, setSelectedCalendarDay] = useState(
    new Date().getDate()
  );
  const [sex, setSex] = useState('male');
  const [weight, setWeight] = useState('70');
  const [activityLevel, setActivityLevel] =
    useState<(typeof ACTIVITY_LEVELS)[number]>('medium');
  const [temperature, setTemperature] = useState('22');
  const [reminderFrequency, setReminderFrequency] = useState('60');
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >('default');
  const [reminderWindowStart, setReminderWindowStart] = useState('08:00');
  const [reminderWindowEnd, setReminderWindowEnd] = useState('21:00');

  const now = useMemo(() => new Date(), []);
  const selectedDate = useMemo(
    () => new Date(now.getFullYear(), now.getMonth(), selectedCalendarDay),
    [now, selectedCalendarDay]
  );
  const remainingForDay = useMemo(
    () => Math.max(goal - consumed, 0),
    [goal, consumed]
  );
  const progress = useMemo(
    () => calculateProgress(consumed, goal),
    [consumed, goal]
  );
  const bottleFillHeight = useMemo(
    () => calculateBottleFillHeight(progress, consumed),
    [progress, consumed]
  );
  const activeDrink = useMemo(
    () =>
      availableDrinks.find((drink) => drink.id === activeDrinkId) ??
      availableDrinks[0],
    [availableDrinks, activeDrinkId]
  );
  const enabledDrinks = useMemo(
    () => availableDrinks.filter((drink) => enabledDrinkIds.includes(drink.id)),
    [availableDrinks, enabledDrinkIds]
  );
  const streakDays = useMemo(() => {
    const distinctDays = new Set(
      history.map((item) => formatDateKey(new Date(item.timestamp)))
    );
    return distinctDays.size > 0 ? distinctDays.size : 1;
  }, [history]);
  const recommendedTarget = useMemo(
    () =>
      calculateRecommendedTarget(
        sex,
        Number(weight),
        activityLevel,
        Number(temperature)
      ),
    [sex, weight, activityLevel, temperature]
  );
  const monthlyDots = useMemo(
    () =>
      buildMonthlyCalendar(now, history).map((item) => ({
        ...item,
        isSelected: item.day === selectedCalendarDay,
      })),
    [now, history, selectedCalendarDay]
  );
  const weeklyChartData = useMemo(
    () => buildWeeklyChartData(history, now),
    [history, now]
  );
  const hasWeeklyData = useMemo(
    () => weeklyChartData.some((item) => item.intake !== null),
    [weeklyChartData]
  );
  const weeklyBars = useMemo(
    () => buildWeeklyBarData(history, now),
    [history, now]
  );
  const monthlyBars = useMemo(
    () => buildMonthlyLineData(history, now, goal),
    [history, now, goal]
  );

  const addIntake = (amount: number, label: string) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setConsumed((prev) => prev + amount);
    setHistory((prev) =>
      [{ label, amount, timestamp: selectedDate.toISOString() }, ...prev].slice(
        0,
        240
      )
    );
  };

  const updateActiveDrink = (drinkId: string, refreshTrivia = false) => {
    setActiveDrinkId(drinkId);
    setSelectedDrinkForTrivia(drinkId);
    setActiveTrivia((prev) =>
      refreshTrivia || drinkId !== selectedDrinkForTrivia
        ? getNextTrivia(drinkId, prev)
        : prev
    );
  };

  const handleBottleClick = () => {
    addIntake(
      Number(selectedBottleAmount),
      `${activeDrink.name} (${formatAmountLabel(Number(selectedBottleAmount))})`
    );
  };

  const resetDay = () => {
    setConsumed(0);
    setHistory([]);
  };

  const toggleDrink = (drinkId: string) => {
    setEnabledDrinkIds((prev) => {
      const exists = prev.includes(drinkId);
      if (exists) {
        const next = prev.filter((id) => id !== drinkId);
        if (next.length === 0) {
          updateActiveDrink(drinkId, true);
          return [drinkId];
        }
        if (activeDrinkId === drinkId) {
          updateActiveDrink(next[0], true);
        }
        return next;
      }
      updateActiveDrink(drinkId, true);
      return [...prev, drinkId];
    });
  };

  const addCustomDrink = () => {
    const trimmedName = customDrinkName.trim();
    const amount = Number(customDrinkAmount);
    if (!trimmedName || !Number.isFinite(amount) || amount <= 0) return;

    const id = `${trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
    const newDrink: Drink = {
      id,
      name: trimmedName,
      defaultAmount: amount,
      emoji: '🥤',
    };

    setAvailableDrinks((prev) => [...prev, newDrink]);
    setEnabledDrinkIds((prev) => [...prev, id]);
    setActiveDrinkId(id);
    setSelectedDrinkForTrivia(id);
    setActiveTrivia(getNextTrivia(id));
    setCustomDrinkName('');
    setCustomDrinkAmount('250');
  };

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    setNotificationPermission(Notification.permission);
  }, []);

  useEffect(() => {
    if (!reminderEnabled || typeof window === 'undefined') return;
    const mins = Number(reminderFrequency);
    if (!mins || mins <= 0) return;

    const timer = window.setInterval(() => {
      const current = new Date();
      const [startHour, startMinute] = reminderWindowStart
        .split(':')
        .map(Number);
      const [endHour, endMinute] = reminderWindowEnd.split(':').map(Number);
      const currentMinutes = current.getHours() * 60 + current.getMinutes();
      const startMinutes = startHour * 60 + startMinute;
      const endMinutes = endHour * 60 + endMinute;
      const withinWindow =
        currentMinutes >= startMinutes && currentMinutes <= endMinutes;
      if (!withinWindow) return;
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Time to hydrate', {
          body: 'Take a few sips and keep the day moving.',
        });
      }
    }, mins * 60 * 1000);

    return () => window.clearInterval(timer);
  }, [
    reminderEnabled,
    reminderFrequency,
    reminderWindowStart,
    reminderWindowEnd,
  ]);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-6">
        <header className="mb-8 flex items-center justify-center">
          <div className="flex items-center gap-2 rounded-full border border-slate-200 p-1">
            {(
              [
                ['tracker', 'Bottle'],
                ['reminders', 'Reminders'],
                ['drinks', 'Drinks'],
                ['insights', 'Tracker'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`min-w-[92px] rounded-full px-4 py-2 text-center text-sm transition ${
                  activeTab === key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {activeTab === 'tracker' ? (
          <main className="flex flex-1 flex-col items-center justify-center gap-6">
            <div className="text-center">
              <div className="flex items-baseline justify-center gap-3">
                <span className="text-5xl font-semibold">{consumed}</span>
                <span className="text-lg text-slate-400">/ {goal} ml</span>
              </div>
              <p className="mt-3 text-sm text-slate-500">
                Remaining for the day:{' '}
                <span className="font-medium text-slate-800">
                  {remainingForDay} ml
                </span>
              </p>
            </div>

            <div className="flex max-w-full items-center gap-3 overflow-x-auto rounded-full border border-slate-200 px-4 py-3">
              {enabledDrinks.map((drink) => {
                const isActive = drink.id === activeDrinkId;
                return (
                  <button
                    key={drink.id}
                    type="button"
                    aria-label={`Activate ${drink.name}`}
                    onClick={() => updateActiveDrink(drink.id, false)}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-sm transition ${
                      isActive
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                    title={drink.name}
                  >
                    <span aria-hidden="true">{drink.emoji}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-center">
              <p className="mt-1 text-base font-medium">{activeDrink.name}</p>
            </div>

            <FacetedBottle
              fillHeight={bottleFillHeight}
              onClick={handleBottleClick}
            />

            <div className="w-full max-w-md space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {QUICK_ADD_OPTIONS.map((amount) => {
                  const active = selectedBottleAmount === String(amount);
                  return (
                    <Button
                      key={amount}
                      variant={active ? 'default' : 'outline'}
                      className="rounded-full"
                      onClick={() => setSelectedBottleAmount(String(amount))}
                    >
                      {amount === 1000 ? '1L' : `${amount}`}
                    </Button>
                  );
                })}
              </div>

              <Progress value={progress} className="h-2" />

              <div className="grid grid-cols-2 gap-3">
                {BASE_DRINKS.filter((drink) =>
                  ['black-coffee', 'regular-coffee', 'tea', 'juice'].includes(
                    drink.id
                  )
                ).map((drink) => (
                  <button
                    key={drink.id}
                    type="button"
                    onClick={() =>
                      addIntake(
                        drink.defaultAmount,
                        `${drink.name} (${formatAmountLabel(
                          drink.defaultAmount
                        )})`
                      )
                    }
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-800">
                        {drink.name}
                      </span>
                      <span className="text-lg" aria-hidden="true">
                        {drink.emoji}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Quick log {drink.defaultAmount} ml
                    </p>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-sm font-medium text-slate-700">
                  Reminder status
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {reminderEnabled
                    ? `Every ${reminderFrequency} min from ${reminderWindowStart} to ${reminderWindowEnd}`
                    : 'Reminders are off'}
                </p>
              </div>

              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={resetDay}
                >
                  Reset
                </Button>
              </div>
            </div>
          </main>
        ) : activeTab === 'reminders' ? (
          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
            <Card className="border border-slate-100 shadow-none">
              <CardContent className="p-6">
                <div className="flex flex-col items-center text-center">
                  <ReminderBell
                    enabled={reminderEnabled}
                    onClick={() => {
                      const nextState = !reminderEnabled;
                      setReminderEnabled(nextState);
                      if (nextState && notificationPermission !== 'granted') {
                        void requestNotificationPermission();
                      }
                    }}
                  />
                  <h2 className="mt-5 text-center text-lg font-medium">
                    Reminders
                  </h2>
                  <p className="mt-1 text-center text-sm text-slate-500">
                    Get hydration nudges during the day
                  </p>
                </div>

                <div className="mt-8 flex flex-col items-center gap-6">
                  <div className="flex w-[70%] items-center justify-between rounded-2xl border border-slate-200 px-4 py-3">
                    <div className="text-left">
                      <p className="font-medium">Water reminders</p>
                      <p className="text-sm text-slate-500">
                        Blue when enabled
                      </p>
                    </div>
                    <Toggle
                      checked={reminderEnabled}
                      onChange={setReminderEnabled}
                    />
                  </div>

                  <div className="flex w-[70%] gap-4">
                    <div className="flex-1 space-y-2 text-center">
                      <label className="block text-sm text-slate-500">
                        Frequency
                      </label>
                      <select
                        value={reminderFrequency}
                        onChange={(e) => setReminderFrequency(e.target.value)}
                        className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-center text-sm"
                      >
                        <option value="30">Every 30 minutes</option>
                        <option value="60">Every 1 hour</option>
                        <option value="90">Every 1.5 hours</option>
                        <option value="120">Every 2 hours</option>
                      </select>
                    </div>

                    <div className="flex-1 space-y-2 text-center">
                      <label className="block text-sm text-slate-500">
                        Daily target
                      </label>
                      <Input
                        type="number"
                        min="1"
                        value={goal}
                        onChange={(e) =>
                          setGoal(Math.max(Number(e.target.value) || 0, 0))
                        }
                        className="rounded-2xl text-center"
                      />
                    </div>
                  </div>

                  <div className="flex w-[70%] gap-4">
                    <div className="flex-1 space-y-2 text-center">
                      <label className="block text-sm text-slate-500">
                        Start time
                      </label>
                      <Input
                        type="time"
                        value={reminderWindowStart}
                        onChange={(e) => setReminderWindowStart(e.target.value)}
                        className="rounded-2xl text-center [text-align-last:center]"
                      />
                    </div>
                    <div className="flex-1 space-y-2 text-center">
                      <label className="block text-sm text-slate-500">
                        End time
                      </label>
                      <Input
                        type="time"
                        value={reminderWindowEnd}
                        onChange={(e) => setReminderWindowEnd(e.target.value)}
                        className="rounded-2xl text-center [text-align-last:center]"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </main>
        ) : activeTab === 'drinks' ? (
          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
            <Card className="border border-slate-100 shadow-none">
              <CardContent className="space-y-6 p-6">
                <div>
                  <h2 className="text-center text-lg font-medium">Drinks</h2>
                  <p className="mt-1 text-center text-sm text-slate-500">
                    Select drinks from one dropdown-like panel. Click again to
                    remove. Clicking any selected icon updates trivia and makes
                    it active on the bottle page.
                  </p>
                </div>

                <div className="space-y-6 transition-all duration-300">
                  <div className="relative z-20">
                    <button
                      type="button"
                      onClick={() => setDrinkMenuOpen((prev) => !prev)}
                      className="flex w-full items-center justify-between rounded-2xl border border-slate-200 px-4 py-3 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-400">
                          Multi-select drinks
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {enabledDrinks.length > 0 ? (
                            enabledDrinks.map((drink) => (
                              <button
                                key={drink.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateActiveDrink(drink.id, true);
                                }}
                                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm ${
                                  drink.id === activeDrinkId
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                <span>{drink.emoji}</span>
                                <span className="truncate">{drink.name}</span>
                              </button>
                            ))
                          ) : (
                            <span className="text-sm text-slate-500">
                              Choose drinks
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`ml-4 shrink-0 text-slate-400 transition ${
                          drinkMenuOpen ? 'rotate-180' : ''
                        }`}
                      >
                        ⌄
                      </span>
                    </button>

                    {drinkMenuOpen ? (
                      <div className="mt-3 w-full rounded-3xl border border-slate-200 bg-white p-4 shadow-xl">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-sm font-medium text-slate-700">
                            Available drinks
                          </p>
                          <button
                            type="button"
                            onClick={() => setDrinkMenuOpen(false)}
                            className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
                          >
                            ✕
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {availableDrinks.map((drink) => {
                            const selected = enabledDrinkIds.includes(drink.id);
                            return (
                              <button
                                key={drink.id}
                                type="button"
                                onClick={() => toggleDrink(drink.id)}
                                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                                  selected
                                    ? 'border-slate-900 bg-slate-900 text-white'
                                    : 'border-slate-200 bg-white text-slate-700'
                                }`}
                              >
                                <span>{drink.emoji}</span>
                                <span>{drink.name}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-5 rounded-2xl border border-dashed border-slate-200 p-4">
                          <div className="mb-3 flex items-center gap-2">
                            <span>➕</span>
                            <p className="text-sm font-medium">
                              Add custom drink
                            </p>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <Input
                              value={customDrinkName}
                              onChange={(e) =>
                                setCustomDrinkName(e.target.value)
                              }
                              placeholder="Coconut water"
                              className="rounded-2xl"
                            />
                            <Input
                              type="number"
                              min="1"
                              value={customDrinkAmount}
                              onChange={(e) =>
                                setCustomDrinkAmount(e.target.value)
                              }
                              placeholder="250"
                              className="rounded-2xl"
                            />
                          </div>
                          <div className="mt-3 flex justify-end">
                            <Button
                              className="rounded-full"
                              onClick={addCustomDrink}
                            >
                              Create drink
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div
                    className={`transition-all duration-300 ${
                      drinkMenuOpen ? 'pt-2' : 'pt-0'
                    }`}
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
                      {enabledDrinks.map((drink) => (
                        <button
                          key={drink.id}
                          type="button"
                          onClick={() => updateActiveDrink(drink.id, true)}
                          className={`flex h-10 w-10 items-center justify-center rounded-full border text-sm transition ${
                            drink.id === selectedDrinkForTrivia
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                          title={drink.name}
                        >
                          <span>{drink.emoji}</span>
                        </button>
                      ))}
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4 transition-all duration-300">
                      <p className="text-sm font-medium text-slate-700">
                        Drink trivia
                      </p>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {activeTrivia}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </main>
        ) : (
          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
            <div className="flex flex-col items-center gap-6 pt-2">
              <div className="flex h-44 w-44 flex-col items-center justify-center rounded-full bg-gradient-to-b from-cyan-300 to-cyan-500 text-white shadow-[0_18px_40px_rgba(34,211,238,0.25)]">
                <div className="text-6xl font-semibold leading-none">
                  {streakDays}
                </div>
                <div className="mt-3 text-center text-sm font-semibold tracking-wide">
                  DAY STREAK
                </div>
              </div>
            </div>

            <Card className="border-0 bg-slate-50 shadow-none">
              <CardContent className="p-6">
                <div className="flex justify-center">
                  <div className="flex items-center rounded-full bg-slate-200 p-1">
                    {(['days', 'weeks', 'months'] as const).map((view) => (
                      <button
                        key={view}
                        type="button"
                        onClick={() => setTrackerView(view)}
                        className={`min-w-[112px] rounded-full px-6 py-3 text-center text-sm font-medium capitalize transition ${
                          trackerView === view
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-400'
                        }`}
                      >
                        {view}
                      </button>
                    ))}
                  </div>
                </div>

                <motion.div
                  key={trackerView}
                  initial={{ opacity: 0.96, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="mt-8 text-center"
                >
                  <h2 className="text-3xl font-semibold text-slate-800">
                    {trackerView === 'days'
                      ? 'Last 7 days'
                      : trackerView === 'weeks'
                      ? 'Last 4 weeks'
                      : 'Last 4 months'}
                  </h2>

                  {trackerView === 'days' ? (
                    hasWeeklyData ? (
                      <div className="mt-8 h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={weeklyChartData}
                            margin={SHARED_TRACKING_CHART_MARGIN}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="day"
                              tickLine={false}
                              axisLine={false}
                              tickMargin={10}
                              padding={SHARED_TRACKING_X_PADDING}
                            />
                            <YAxis
                              domain={SHARED_TRACKING_Y_DOMAIN}
                              ticks={
                                SHARED_TRACKING_Y_TICKS as unknown as number[]
                              }
                              tickFormatter={(value) => `${value}`}
                              tickLine={false}
                              axisLine={false}
                              width={SHARED_TRACKING_Y_AXIS_WIDTH}
                              label={{
                                value: 'liter',
                                angle: 0,
                                position: 'insideLeft',
                                offset: -2,
                                style: {
                                  textAnchor: 'middle',
                                  fill: '#94a3b8',
                                  fontSize: 12,
                                },
                              }}
                            />
                            <Tooltip
                              formatter={(value) => [`${value} L`, 'Intake']}
                            />
                            <Line
                              type="monotone"
                              dataKey="intake"
                              connectNulls={false}
                              strokeWidth={3}
                              dot={{ r: 4 }}
                              activeDot={{ r: 6 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="mt-8 flex h-[280px] w-full items-center justify-center rounded-2xl border border-dashed border-slate-200">
                        <p className="text-xl font-medium text-slate-300">
                          No entries
                        </p>
                      </div>
                    )
                  ) : trackerView === 'weeks' ? (
                    <div className="mt-8 space-y-4">
                      <div className="flex justify-end">
                        <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs text-slate-500 shadow-sm">
                          <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                          <span>Weekly average</span>
                        </div>
                      </div>
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={weeklyBars}
                            margin={SHARED_TRACKING_CHART_MARGIN}
                            barCategoryGap={18}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="label"
                              tickLine={false}
                              axisLine={false}
                              padding={SHARED_TRACKING_X_PADDING}
                            />
                            <YAxis
                              domain={SHARED_TRACKING_Y_DOMAIN}
                              ticks={
                                SHARED_TRACKING_Y_TICKS as unknown as number[]
                              }
                              tickFormatter={(value) => `${value}`}
                              tickLine={false}
                              axisLine={false}
                              width={SHARED_TRACKING_Y_AXIS_WIDTH}
                              label={{
                                value: 'liter',
                                angle: 0,
                                position: 'insideLeft',
                                offset: -2,
                                style: {
                                  textAnchor: 'middle',
                                  fill: '#94a3b8',
                                  fontSize: 12,
                                },
                              }}
                            />
                            <Tooltip
                              formatter={(value, name) => [
                                `${value} L`,
                                name === 'average'
                                  ? 'Average per day'
                                  : 'Weekly total',
                              ]}
                            />
                            <Bar
                              dataKey="litres"
                              radius={[10, 10, 0, 0]}
                              fill="#d1d5db"
                            />
                            {weeklyBars.map((week) => (
                              <ReferenceDot
                                key={week.label}
                                x={week.label}
                                y={week.average}
                                r={4}
                                fill="#0ea5e9"
                                stroke="none"
                              />
                            ))}
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-8 space-y-6">
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={monthlyBars}
                            margin={SHARED_TRACKING_CHART_MARGIN}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="label"
                              tickLine={false}
                              axisLine={false}
                              padding={SHARED_TRACKING_X_PADDING}
                            />
                            <YAxis
                              domain={SHARED_TRACKING_Y_DOMAIN}
                              ticks={
                                SHARED_TRACKING_Y_TICKS as unknown as number[]
                              }
                              tickFormatter={(value) => `${value}`}
                              tickLine={false}
                              axisLine={false}
                              width={SHARED_TRACKING_Y_AXIS_WIDTH}
                              label={{
                                value: 'liter',
                                angle: 0,
                                position: 'insideLeft',
                                offset: -2,
                                style: {
                                  textAnchor: 'middle',
                                  fill: '#94a3b8',
                                  fontSize: 12,
                                },
                              }}
                            />
                            <Tooltip
                              formatter={(value) => [
                                `${value} L`,
                                'Average per day',
                              ]}
                            />
                            <Line
                              type="monotone"
                              dataKey="averagePerDay"
                              connectNulls={false}
                              strokeWidth={3}
                              dot={{ r: 4 }}
                              activeDot={{ r: 6 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="grid gap-3 md:grid-cols-4">
                        {monthlyBars.map((month) => (
                          <div
                            key={month.label}
                            className="rounded-2xl bg-white px-4 py-4 text-left shadow-sm"
                          >
                            <p className="text-sm font-medium text-slate-800">
                              {month.label}
                            </p>
                            <p className="mt-2 text-sm text-slate-500">
                              Avg/day: {month.averagePerDay} L
                            </p>
                            <p className="text-sm text-slate-500">
                              Target reached: {month.reached} days
                            </p>
                            <p className="text-sm text-slate-500">
                              Above 50%: {month.half} days
                            </p>
                            <p className="text-sm text-slate-500">
                              Active days: {month.active}
                            </p>
                            <p className="text-sm text-slate-500">
                              Total: {month.litres} L
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-none">
              <CardContent className="p-6">
                <div className="text-center">
                  <h2 className="text-5xl font-semibold text-slate-800">
                    {MONTH_LABELS[now.getMonth()]}
                  </h2>
                </div>
                <div className="mt-8 grid grid-cols-7 gap-y-4 text-center text-xl font-semibold text-cyan-500">
                  {WEEKDAY_LABELS.map((day) => (
                    <div key={day}>{day.charAt(0).toUpperCase()}</div>
                  ))}
                </div>
                <div className="mt-8 grid grid-cols-7 place-items-center gap-y-16">
                  {monthlyDots.map((dot) => (
                    <button
                      key={dot.day}
                      type="button"
                      onClick={() => {
                        if (!dot.isFuture) setSelectedCalendarDay(dot.day);
                      }}
                      className={`flex items-center justify-center rounded-full text-[11px] transition ${
                        dot.isSelected
                          ? 'h-16 w-16 bg-slate-800 text-base font-semibold text-white'
                          : dot.isFuture
                          ? 'h-8 w-8 bg-slate-100 text-slate-300'
                          : dot.filled
                          ? 'h-8 w-8 bg-cyan-400 text-white'
                          : 'h-8 w-8 bg-slate-200 text-slate-500 hover:bg-slate-300'
                      }`}
                      disabled={dot.isFuture}
                      aria-label={`Select ${MONTH_LABELS[now.getMonth()]} ${
                        dot.day
                      }`}
                    >
                      {dot.day}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-100 shadow-none">
              <CardContent className="p-6 text-center">
                <div className="mb-6 flex flex-col items-center gap-3 text-center">
                  <div className="rounded-2xl bg-slate-100 p-3">🔥</div>
                  <div>
                    <h2 className="text-lg font-medium">Target calculator</h2>
                    <p className="text-sm text-slate-500">
                      Estimate a daily target using body and weather inputs.
                    </p>
                  </div>
                </div>

                <div className="mx-auto grid max-w-2xl gap-4 text-center md:grid-cols-2">
                  <div className="space-y-2 text-center">
                    <label className="text-sm text-slate-500">Sex</label>
                    <select
                      value={sex}
                      onChange={(e) => setSex(e.target.value)}
                      className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-center text-sm"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="space-y-2 text-center">
                    <label className="text-sm text-slate-500">
                      Weight (kg)
                    </label>
                    <Input
                      type="number"
                      min="1"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="rounded-2xl text-center"
                    />
                  </div>
                  <div className="space-y-2 text-center">
                    <label className="text-sm text-slate-500">
                      Activity level
                    </label>
                    <select
                      value={activityLevel}
                      onChange={(e) =>
                        setActivityLevel(
                          e.target.value as (typeof ACTIVITY_LEVELS)[number]
                        )
                      }
                      className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-center text-sm"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <div className="space-y-2 text-center">
                    <label className="text-sm text-slate-500">
                      Temperature (C)
                    </label>
                    <Input
                      type="number"
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                      className="rounded-2xl text-center"
                    />
                  </div>
                </div>

                <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-center">
                  <p className="text-sm text-slate-500">
                    Suggested daily target
                  </p>
                  <div className="mt-2 flex items-baseline justify-center gap-2">
                    <span className="text-4xl font-semibold text-slate-900">
                      {recommendedTarget}
                    </span>
                    <span className="text-slate-400">ml</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-500">
                    You can copy this value into your daily target in the
                    Reminders tab.
                  </p>
                </div>
              </CardContent>
            </Card>
          </main>
        )}

        <div className="mt-6 text-[10px] text-slate-400 text-right pr-2">
          Created by Prajwal Batli
        </div>
      </div>
    </div>
  );
}

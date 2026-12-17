import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  BarChart3,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Download,
  Activity,
  PieChart,
  Calendar,
  ExternalLink,
  MessageSquare,
  QrCode,
  Phone,
  Scan,
  ArrowRight,
  Info,
  Eye,
  ChevronDown,
  Globe,
  Mail,
  Layers,
  X,
  Copy,
  Check,
  AlertCircle
} from 'lucide-react';
import { getAnalyticsSummary } from '../services/api';

const DATE_RANGE_DAYS = {
  'Last 7 Days': 7,
  'Last 30 Days': 30,
  'Last 90 Days': 90,
  'All Time': null
};

const DONUT_RADIUS = 38;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

const CATEGORY_CONFIG = [
  {
    key: 'Phishing',
    color: '#2563EB',
    darkColor: '#3982F6',
    dotClass: 'bg-[#2563EB] dark:bg-[#3982F6]',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-[#17243B] dark:text-[#60A5FA] dark:border-[#263650]'
  },
  {
    key: 'OTP Fraud',
    color: '#7C3AED',
    darkColor: '#8B5CF6',
    dotClass: 'bg-[#7C3AED] dark:bg-[#8B5CF6]',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-[#1D1B3A] dark:text-[#A78BFA] dark:border-[#6554F5]/40'
  },
  {
    key: 'Investment Scams',
    color: '#F59E0B',
    darkColor: '#FBBF24',
    dotClass: 'bg-[#F59E0B] dark:bg-[#FBBF24]',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-[#271E14] dark:text-[#FBBF24] dark:border-[#78350F]/60'
  },
  {
    key: 'Malware',
    color: '#EF4444',
    darkColor: '#F87171',
    dotClass: 'bg-[#EF4444] dark:bg-[#F87171]',
    badgeClass: 'bg-red-50 text-red-700 border-red-200/80 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60'
  }
];

function parseScanDate(scan) {
  const raw = scan?.rawDate || scan?.created_at || scan?.date;
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const normalized =
    typeof raw === 'string' && !raw.includes('T') && /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)
      ? raw.replace(' ', 'T')
      : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isThreatScan(scan) {
  const verdict = String(scan?.verdict || '').toLowerCase();
  const score = Number(scan?.score ?? scan?.risk_score ?? 0);
  return (
    verdict === 'high risk' ||
    verdict === 'danger' ||
    verdict === 'scam' ||
    verdict === 'dangerous' ||
    score >= 70
  );
}

function isSuspiciousScan(scan) {
  if (isThreatScan(scan)) return false;
  const verdict = String(scan?.verdict || '').toLowerCase();
  const score = Number(scan?.score ?? scan?.risk_score ?? 0);
  return verdict === 'suspicious' || (score >= 35 && score < 70);
}

function getNormalizedVerdictMeta(scan) {
  const score = Math.max(0, Math.min(100, Math.round(Number(scan?.score ?? scan?.risk_score ?? 0) || 0)));
  if (isThreatScan(scan)) {
    return {
      label: 'Dangerous',
      riskLabel: 'High',
      score,
      badgeClass:
        'bg-red-50 text-red-700 border-red-200/90 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60',
      dotClass: 'bg-red-500 dark:bg-[#F87171]',
      riskTextClass: 'text-red-600 dark:text-[#F87171]',
      barColor: '#EF4444'
    };
  }
  if (isSuspiciousScan(scan)) {
    return {
      label: 'Suspicious',
      riskLabel: 'Medium',
      score,
      badgeClass:
        'bg-amber-50 text-amber-700 border-amber-200/90 dark:bg-[#271E14] dark:text-[#FBBF24] dark:border-[#78350F]/60',
      dotClass: 'bg-amber-500 dark:bg-[#FBBF24]',
      riskTextClass: 'text-amber-600 dark:text-[#FBBF24]',
      barColor: '#F59E0B'
    };
  }
  return {
    label: 'Safe',
    riskLabel: 'Low',
    score,
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200/90 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#065F46]/60',
    dotClass: 'bg-emerald-500 dark:bg-[#34D399]',
    riskTextClass: 'text-emerald-600 dark:text-[#34D399]',
    barColor: '#10B981'
  };
}

function classifyThreatCategory(scan) {
  const explicit = String(scan?.scamCategory || scan?.primary_category || scan?.category || '').toLowerCase();
  if (explicit) {
    if (/(otp|pin|kyc|upi|bank|sms|smishing|vishing)/.test(explicit)) return 'OTP Fraud';
    if (/(crypto|invest|trading|forex|financial|ponzi|wallet)/.test(explicit)) return 'Investment Scams';
    if (/(malware|trojan|apk|virus|ransomware|spyware)/.test(explicit)) return 'Malware';
    if (/(phish|impersonat|credential|brand)/.test(explicit)) return 'Phishing';
  }

  const haystack = [
    scan?.content,
    scan?.scamCategory,
    scan?.category,
    scan?.type,
    ...(Array.isArray(scan?.indicators) ? scan.indicators : [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (/\b(otp|pin|kyc|upi|bank|verification code|cvv|passcode)\b/.test(haystack)) {
    return 'OTP Fraud';
  }
  if (/\b(crypto|usdt|bitcoin|btc|eth|trading|investment|profit|wallet|forex|roi)\b/.test(haystack)) {
    return 'Investment Scams';
  }
  if (/\b(apk|malware|trojan|virus|ransomware|spyware|payload|\.exe|accessibility)\b/.test(haystack)) {
    return 'Malware';
  }
  return 'Phishing';
}

function getScanTypeDisplay(rawType) {
  const t = String(rawType || 'URL').toUpperCase();
  if (t.includes('QR')) return { label: 'QR', icon: QrCode, pillClass: 'bg-purple-50 text-[#7C3AED] border-purple-200/70 dark:bg-[#1D1B3A] dark:text-[#A78BFA] dark:border-[#6554F5]/40' };
  if (t.includes('PHONE')) return { label: 'Phone', icon: Phone, pillClass: 'bg-pink-50 text-pink-600 border-pink-200/70 dark:bg-[#2A1525] dark:text-[#F472B6] dark:border-[#7F1D5D]/40' };
  if (t.includes('EMAIL') || t.includes('MAIL')) return { label: 'Email', icon: Mail, pillClass: 'bg-indigo-50 text-[#4F46E5] border-indigo-200/70 dark:bg-[#17243B] dark:text-[#818CF8] dark:border-[#263650]' };
  if (t.includes('MESSAGE') || t.includes('SMS') || t.includes('TEXT')) return { label: 'Message', icon: MessageSquare, pillClass: 'bg-indigo-50 text-[#4F46E5] border-indigo-200/70 dark:bg-[#17243B] dark:text-[#818CF8] dark:border-[#263650]' };
  if (t.includes('MULTI')) return { label: 'Multi', icon: Layers, pillClass: 'bg-blue-50 text-[#2563EB] border-blue-200/70 dark:bg-[#17243B] dark:text-[#60A5FA] dark:border-[#263650]' };
  return { label: 'URL', icon: Globe, pillClass: 'bg-blue-50 text-[#2563EB] border-blue-200/70 dark:bg-[#17243B] dark:text-[#60A5FA] dark:border-[#263650]' };
}

function formatCompactDate(scan) {
  const dt = parseScanDate(scan);
  if (!dt) return scan?.timestamp || scan?.date || 'Recently';
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ', ' +
    dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function buildSmoothSvgPath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

function computeDeltaText(currentVal, priorVal) {
  if (priorVal <= 0) return null;
  const pctChange = Math.round(((currentVal - priorVal) / priorVal) * 100);
  if (pctChange === 0) return '0% vs prior period';
  return `${pctChange > 0 ? '+' : ''}${pctChange}% vs prior`;
}

export default function AnalyticsView({
  scans = [],
  searchQuery = '',
  loading = false,
  error = '',
  onRefresh,
  onNavigateToScan,
  onViewHistory,
  onInspectScan
}) {
  const [dateRange, setDateRange] = useState('Last 30 Days');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [analyticsSynced, setAnalyticsSynced] = useState(false);
  const [localError, setLocalError] = useState('');
  const [dismissedError, setDismissedError] = useState(false);
  const [referenceTimeMs, setReferenceTimeMs] = useState(() => Date.now());
  const [hoveredPointIdx, setHoveredPointIdx] = useState(null);
  const [hoveredSliceKey, setHoveredSliceKey] = useState(null);
  const [openTooltipKey, setOpenTooltipKey] = useState(null);
  const [activeDetailScan, setActiveDetailScan] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  // Measure trend chart container for crisp, undistorted 1:1 SVG rendering
  const chartContainerRef = useRef(null);
  const [chartSize, setChartSize] = useState({ width: 520, height: 180 });

  const hasTrendChart = !(loading && scans.length === 0) && filteredScans.length > 0;

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(120, Math.floor(rect.height));
      setChartSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    }
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        setChartSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasTrendChart]);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await getAnalyticsSummary();
      if (res && res.data) {
        setAnalyticsSynced(true);
        setLocalError('');
      }
    } catch (err) {
      setAnalyticsSynced(false);
      if (err?.response?.status >= 500) {
        setLocalError(err?.friendlyMessage || 'Unable to sync analytics summary.');
      }
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    getAnalyticsSummary()
      .then((res) => {
        if (isMounted && res && res.data) {
          setAnalyticsSynced(true);
        }
      })
      .catch(() => {
        if (isMounted) setAnalyticsSynced(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Filter scans by selected date range and global search query
  const { filteredScans, priorScans } = useMemo(() => {
    const daysLimit = DATE_RANGE_DAYS[dateRange];
    const windowMs = daysLimit ? daysLimit * 24 * 60 * 60 * 1000 : null;
    const cutoffMs = windowMs ? referenceTimeMs - windowMs : null;
    const priorCutoffMs = windowMs ? cutoffMs - windowMs : null;
    const query = (searchQuery || '').trim().toLowerCase();

    const matchesQuery = (scan) => {
      if (!query) return true;
      const matchContent = (scan.content || '').toLowerCase().includes(query);
      const matchType = (scan.type || '').toLowerCase().includes(query);
      const matchVerdict = (scan.verdict || '').toLowerCase().includes(query);
      return matchContent || matchType || matchVerdict;
    };

    const current = [];
    const prior = [];

    (scans || []).forEach((scan) => {
      if (!matchesQuery(scan)) return;
      const dt = parseScanDate(scan);
      if (!cutoffMs || !dt) {
        current.push(scan);
        return;
      }
      const ts = dt.getTime();
      if (ts >= cutoffMs) {
        current.push(scan);
      } else if (priorCutoffMs !== null && ts >= priorCutoffMs && ts < cutoffMs) {
        prior.push(scan);
      }
    });

    current.sort((a, b) => {
      const ta = parseScanDate(a)?.getTime() || 0;
      const tb = parseScanDate(b)?.getTime() || 0;
      return tb - ta;
    });

    return { filteredScans: current, priorScans: prior };
  }, [scans, dateRange, searchQuery, referenceTimeMs]);

  // Real KPI Metrics
  const totalScans = filteredScans.length;
  const threatsDetected = useMemo(() => filteredScans.filter(isThreatScan).length, [filteredScans]);
  const suspiciousCount = useMemo(() => filteredScans.filter(isSuspiciousScan).length, [filteredScans]);
  const safeCount = useMemo(
    () => Math.max(0, totalScans - threatsDetected - suspiciousCount),
    [totalScans, threatsDetected, suspiciousCount]
  );

  // Prior period counts (used strictly when meaningful comparison data exists)
  const hasPriorComparison = priorScans.length > 0 && dateRange !== 'All Time';
  const priorThreats = useMemo(() => priorScans.filter(isThreatScan).length, [priorScans]);
  const priorSuspicious = useMemo(() => priorScans.filter(isSuspiciousScan).length, [priorScans]);
  const priorSafe = useMemo(
    () => Math.max(0, priorScans.length - priorThreats - priorSuspicious),
    [priorScans, priorThreats, priorSuspicious]
  );

  const threatRate = totalScans > 0 ? Math.round((threatsDetected / totalScans) * 100) : 0;
  const suspiciousRate = totalScans > 0 ? Math.round((suspiciousCount / totalScans) * 100) : 0;
  const safeRate = totalScans > 0 ? Math.round((safeCount / totalScans) * 100) : 0;

  // Real Scam Trends time-series buckets mapped to exact responsive SVG dimensions
  const trendData = useMemo(() => {
    if (filteredScans.length === 0) {
      return { buckets: [], yTicks: [0, 1, 2, 3, 4], maxVal: 4, linePath: '', areaPath: '', coords: [], bounds: null };
    }

    const bucketCount = dateRange === 'Last 7 Days' ? 7 : 8;
    const datedScans = filteredScans.map((s) => parseScanDate(s)?.getTime()).filter(Boolean);

    const endMs = referenceTimeMs;
    let startMs;
    if (DATE_RANGE_DAYS[dateRange]) {
      startMs = endMs - (DATE_RANGE_DAYS[dateRange] - 1) * 24 * 60 * 60 * 1000;
    } else if (datedScans.length > 1) {
      startMs = Math.min(...datedScans);
    } else {
      startMs = endMs - 6 * 24 * 60 * 60 * 1000;
    }

    const safeSpan = Math.max(24 * 60 * 60 * 1000, endMs - startMs);
    const stepMs = safeSpan / (bucketCount - 1);

    const buckets = Array.from({ length: bucketCount }, (_, idx) => {
      const bucketDate = new Date(startMs + idx * stepMs);
      return {
        label: bucketDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        fullDate: bucketDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        startMs: idx === 0 ? -Infinity : startMs + (idx - 0.5) * stepMs,
        endMs: idx === bucketCount - 1 ? Infinity : startMs + (idx + 0.5) * stepMs,
        threats: 0,
        total: 0
      };
    });

    filteredScans.forEach((scan) => {
      const dt = parseScanDate(scan);
      const ts = dt ? dt.getTime() : endMs;
      let targetIdx = buckets.findIndex((b) => ts >= b.startMs && ts < b.endMs);
      if (targetIdx === -1) targetIdx = buckets.length - 1;
      buckets[targetIdx].total += 1;
      if (isThreatScan(scan) || isSuspiciousScan(scan)) {
        buckets[targetIdx].threats += 1;
      }
    });

    const rawMax = Math.max(...buckets.map((b) => b.threats), 1);
    const maxVal = Math.max(4, Math.ceil(rawMax / 4) * 4);
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(maxVal * (1 - r)));

    const padLeft = 32;
    const padRight = 14;
    const padTop = 14;
    const padBottom = 14;
    const chartRight = Math.max(padLeft + 80, chartSize.width - padRight);
    const chartBottom = Math.max(padTop + 50, chartSize.height - padBottom);
    const usableW = chartRight - padLeft;
    const usableH = chartBottom - padTop;

    const coords = buckets.map((b, idx) => ({
      ...b,
      x: padLeft + (idx / (buckets.length - 1)) * usableW,
      y: chartBottom - (b.threats / maxVal) * usableH
    }));

    const linePath = buildSmoothSvgPath(coords);
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)},${chartBottom} L ${coords[0].x.toFixed(1)},${chartBottom} Z`
        : '';

    return {
      buckets,
      yTicks,
      maxVal,
      linePath,
      areaPath,
      coords,
      bounds: { padLeft, chartRight, padTop, chartBottom, usableH }
    };
  }, [filteredScans, dateRange, referenceTimeMs, chartSize]);

  // Real Scam Types Distribution (Phishing, OTP Fraud, Investment Scams, Malware)
  const distributionData = useMemo(() => {
    const categories = CATEGORY_CONFIG.map((c) => ({ ...c, count: 0 }));

    const threatItems = filteredScans.filter((s) => isThreatScan(s) || isSuspiciousScan(s));
    threatItems.forEach((scan) => {
      const cat = classifyThreatCategory(scan);
      const target = categories.find((c) => c.key === cat);
      if (target) target.count += 1;
    });

    const total = threatItems.length;
    if (total === 0) {
      return {
        total: 0,
        slices: categories.map((c) => ({ ...c, pct: 0, dashArray: `0 ${DONUT_CIRCUMFERENCE}`, dashOffset: 0 }))
      };
    }

    const exactPcts = categories.map((c) => (c.count / total) * 100);
    const floored = exactPcts.map((p) => Math.floor(p));
    const remainder = 100 - floored.reduce((acc, v) => acc + v, 0);
    const indicesByFrac = exactPcts
      .map((p, i) => ({ i, frac: p - floored[i] }))
      .sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < remainder; k++) {
      floored[indicesByFrac[k].i] += 1;
    }

    let runningOffset = 0;
    const slices = categories.map((c, idx) => {
      const pct = floored[idx];
      const arcLen = (c.count / total) * DONUT_CIRCUMFERENCE;
      const slice = {
        ...c,
        pct,
        dashArray: `${arcLen.toFixed(2)} ${(DONUT_CIRCUMFERENCE - arcLen).toFixed(2)}`,
        dashOffset: -runningOffset
      };
      runningOffset += arcLen;
      return slice;
    });

    return { total, slices };
  }, [filteredScans]);

  // Real Detection Sources breakdown
  const detectionSources = useMemo(() => {
    const counts = { url: 0, message: 0, qr: 0, phone: 0 };
    filteredScans.forEach((scan) => {
      const t = (scan.type || '').toLowerCase();
      if (t.includes('qr')) counts.qr += 1;
      else if (t.includes('phone') || t.includes('screenshot') || t.includes('image')) counts.phone += 1;
      else if (t.includes('message') || t.includes('sms') || t.includes('email') || t.includes('text')) counts.message += 1;
      else counts.url += 1;
    });

    const denom = filteredScans.length || 1;
    const pct = (val) => (filteredScans.length > 0 ? Math.round((val / denom) * 100) : 0);

    return [
      {
        label: 'URL & Domain',
        count: counts.url,
        pct: pct(counts.url),
        barClass: 'bg-linear-to-r from-[#2563EB] to-[#3B82F6] dark:from-[#3982F6] dark:to-[#60A5FA]',
        iconBg: 'bg-blue-50 text-[#2563EB] border-blue-100 dark:bg-[#17243B] dark:text-[#3982F6] dark:border-[#263650]',
        trackBg: 'bg-blue-50/90 dark:bg-[#101B30]',
        icon: ExternalLink
      },
      {
        label: 'Message & Email',
        count: counts.message,
        pct: pct(counts.message),
        barClass: 'bg-linear-to-r from-[#4F46E5] to-[#7C3AED] dark:from-[#6554F5] dark:to-[#8B5CF6]',
        iconBg: 'bg-indigo-50 text-[#4F46E5] border-indigo-100 dark:bg-[#17243B] dark:text-[#818CF8] dark:border-[#263650]',
        trackBg: 'bg-indigo-50/90 dark:bg-[#101B30]',
        icon: MessageSquare
      },
      {
        label: 'QR Code',
        count: counts.qr,
        pct: pct(counts.qr),
        barClass: 'bg-linear-to-r from-[#7C3AED] to-[#9333EA] dark:from-[#7C3AED] dark:to-[#A855F7]',
        iconBg: 'bg-purple-50 text-[#7C3AED] border-purple-100 dark:bg-[#17243B] dark:text-[#A78BFA] dark:border-[#263650]',
        trackBg: 'bg-purple-50/90 dark:bg-[#101B30]',
        icon: QrCode
      },
      {
        label: 'Phone & Media',
        count: counts.phone,
        pct: pct(counts.phone),
        barClass: 'bg-linear-to-r from-indigo-500 to-blue-500 dark:from-[#3982F6] dark:to-[#6554F5]',
        iconBg: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-[#17243B] dark:text-[#A1AEC3] dark:border-[#263650]',
        trackBg: 'bg-slate-100/90 dark:bg-[#101B30]',
        icon: Phone
      }
    ];
  }, [filteredScans]);

  const recentActivity = useMemo(() => filteredScans.slice(0, 4), [filteredScans]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setDismissedError(false);
    setLocalError('');
    setReferenceTimeMs(Date.now());
    try {
      await Promise.all([
        fetchAnalytics(),
        onRefresh ? onRefresh() : Promise.resolve()
      ]);
    } catch {
      setLocalError('Unable to refresh analytics from backend.');
    } finally {
      setTimeout(() => setIsRefreshing(false), 350);
    }
  };

  const handleExportAnalytics = () => {
    const rows = [
      ['ScamSense AI Analytics Report', '', ''],
      ['Date Range', dateRange, ''],
      ['Exported At', new Date().toISOString(), ''],
      ['', '', ''],
      ['Summary Metric', 'Count', 'Notes / Share'],
      ['Total Scans', String(totalScans), totalScans > 0 ? '100%' : '0%'],
      ['Threats Detected', String(threatsDetected), `${threatRate}%`],
      ['Suspicious', String(suspiciousCount), `${suspiciousRate}%`],
      ['Safe', String(safeCount), `${safeRate}%`],
      ['', '', ''],
      ['Scam Type', 'Threat Count', 'Share'],
      ...distributionData.slices.map((s) => [s.key, String(s.count), `${s.pct}%`]),
      ['', '', ''],
      ['Detection Source', 'Scan Count', 'Share'],
      ...detectionSources.map((src) => [src.label, String(src.count), `${src.pct}%`]),
      ['', '', ''],
      ['Recent Scan Type', 'Scanned Item', 'Risk Score / Verdict', 'Date'],
      ...filteredScans.slice(0, 25).map((item) => {
        const meta = getNormalizedVerdictMeta(item);
        return [
          getScanTypeDisplay(item.type).label,
          item.content || '',
          `${meta.score}/100 (${meta.label})`,
          formatCompactDate(item)
        ];
      })
    ];

    const csvBody = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `scamsense_analytics_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const kpiCards = [
    {
      key: 'total',
      label: 'Total Scans',
      value: totalScans.toLocaleString(),
      tooltip: 'Total URL, message, email, phone, and QR scans analyzed in the selected date range.',
      indicator: hasPriorComparison
        ? computeDeltaText(totalScans, priorScans.length)
        : totalScans > 0
        ? dateRange
        : 'No scans in period',
      indicatorTone: 'neutral',
      icon: BarChart3,
      topBar: 'bg-[#2563EB] dark:bg-[#3982F6]',
      iconBox:
        'bg-blue-50 text-[#2563EB] border border-blue-100 dark:bg-[#17243B] dark:text-[#3982F6] dark:border-[#263650]',
      pillClass:
        'bg-blue-50/80 text-[#1D4ED8] border-blue-200/70 dark:bg-[#17243B] dark:text-[#93C5FD] dark:border-[#263650]',
      mutedPillClass:
        'bg-slate-50 text-slate-500 border-slate-200/80 dark:bg-[#17243B] dark:text-[#77869F] dark:border-[#263650]',
      hoverBorder: 'hover:border-blue-300/80 dark:hover:border-[#3982F6]/60'
    },
    {
      key: 'threats',
      label: 'Threats Detected',
      value: threatsDetected.toLocaleString(),
      tooltip: 'Scans classified as Dangerous / High Risk (risk score ≥ 70 or confirmed scam indicators).',
      indicator: hasPriorComparison
        ? computeDeltaText(threatsDetected, priorThreats)
        : totalScans > 0
        ? `${threatRate}% of scans`
        : 'No threats recorded',
      icon: ShieldAlert,
      topBar: 'bg-[#EF4444] dark:bg-[#F87171]',
      iconBox:
        'bg-red-50 text-[#EF4444] border border-red-100 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/50',
      pillClass:
        'bg-red-50/85 text-red-700 border-red-200/80 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60',
      mutedPillClass:
        'bg-slate-50 text-slate-500 border-slate-200/80 dark:bg-[#17243B] dark:text-[#77869F] dark:border-[#263650]',
      hoverBorder: 'hover:border-red-300/80 dark:hover:border-[#F87171]/50'
    },
    {
      key: 'suspicious',
      label: 'Suspicious',
      value: suspiciousCount.toLocaleString(),
      tooltip: 'Scans flagged for caution due to anomalous patterns or medium-risk signals (score 35–69).',
      indicator: hasPriorComparison
        ? computeDeltaText(suspiciousCount, priorSuspicious)
        : totalScans > 0
        ? `${suspiciousRate}% of scans`
        : 'No flagged items',
      icon: AlertTriangle,
      topBar: 'bg-[#F59E0B] dark:bg-[#FBBF24]',
      iconBox:
        'bg-amber-50 text-[#D97706] border border-amber-100 dark:bg-[#271E14] dark:text-[#FBBF24] dark:border-[#78350F]/50',
      pillClass:
        'bg-amber-50/85 text-amber-700 border-amber-200/80 dark:bg-[#271E14] dark:text-[#FBBF24] dark:border-[#78350F]/60',
      mutedPillClass:
        'bg-slate-50 text-slate-500 border-slate-200/80 dark:bg-[#17243B] dark:text-[#77869F] dark:border-[#263650]',
      hoverBorder: 'hover:border-amber-300/80 dark:hover:border-[#FBBF24]/50'
    },
    {
      key: 'safe',
      label: 'Safe',
      value: safeCount.toLocaleString(),
      tooltip: 'Scans verified as Safe with low risk and no critical threat signals (risk score < 35).',
      indicator: hasPriorComparison
        ? computeDeltaText(safeCount, priorSafe)
        : totalScans > 0
        ? `${safeRate}% of scans`
        : 'Awaiting scan data',
      icon: ShieldCheck,
      topBar: 'bg-[#10B981] dark:bg-[#34D399]',
      iconBox:
        'bg-emerald-50 text-[#059669] border border-emerald-100 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#065F46]/50',
      pillClass:
        'bg-emerald-50/85 text-emerald-700 border-emerald-200/80 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#065F46]/60',
      mutedPillClass:
        'bg-slate-50 text-slate-500 border-slate-200/80 dark:bg-[#17243B] dark:text-[#77869F] dark:border-[#263650]',
      hoverBorder: 'hover:border-emerald-300/80 dark:hover:border-[#34D399]/50'
    }
  ];

  const activeHoveredPoint = hoveredPointIdx !== null ? trendData.coords[hoveredPointIdx] : null;
  const activeHoveredSlice = hoveredSliceKey
    ? distributionData.slices.find((s) => s.key === hoveredSliceKey)
    : null;
  const activeErrorMessage = !dismissedError ? (localError || error) : '';
  const isInitialLoading = loading && scans.length === 0;

  return (
    <div className="analytics-grid-shell animate-in fade-in duration-300">
      {/* ROW 1: PAGE TITLE AND ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-linear-to-tr from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shadow-sm shadow-indigo-500/20 dark:shadow-none shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-tight">
                Analytics
              </h1>
              {analyticsSynced && !activeErrorMessage && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-[#0F2622] border border-emerald-200/80 dark:border-[#065F46]/60 text-[10.5px] font-semibold text-emerald-700 dark:text-[#34D399]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-[#34D399]" />
                  Live Sync
                </span>
              )}
              {activeErrorMessage && (
                <span
                  title={activeErrorMessage}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-[#271E14] border border-amber-200/80 dark:border-[#78350F]/60 text-[10.5px] font-semibold text-amber-700 dark:text-[#FBBF24]"
                >
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[180px] sm:max-w-[240px]">Offline cache</span>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    className="underline hover:no-underline cursor-pointer"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss status notice"
                    onClick={() => setDismissedError(true)}
                    className="ml-0.5 hover:opacity-75 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#A1AEC3] mt-0.5 leading-snug truncate">
              Overview of scan volume, threat detections, and risk trends.
            </p>
          </div>
        </div>

        {/* Aligned Action Controls */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
          {/* Date-Range Selector */}
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#3982F6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              aria-label="Select date range"
              className="appearance-none h-9 pl-8.5 pr-8 rounded-xl border border-indigo-100/90 dark:border-[#263650] bg-white dark:bg-[#17243B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] hover:border-indigo-300 dark:hover:border-[#3982F6]/60 focus:outline-hidden focus:ring-2 focus:ring-[#4F46E5]/15 focus:border-[#4F46E5] dark:focus:ring-[#6554F5]/25 dark:focus:border-[#6554F5] cursor-pointer transition-colors"
            >
              <option value="Last 7 Days">Last 7 Days</option>
              <option value="Last 30 Days">Last 30 Days</option>
              <option value="Last 90 Days">Last 90 Days</option>
              <option value="All Time">All Time</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-[#A1AEC3] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="Refresh analytics"
            title="Refresh Analytics"
            className="h-9 px-3 rounded-xl border border-indigo-100/90 dark:border-[#263650] bg-white dark:bg-[#17243B] hover:bg-[#F5F7FF] dark:hover:bg-[#1D2D4A] hover:border-indigo-300 dark:hover:border-[#3982F6]/60 text-slate-600 dark:text-[#A1AEC3] hover:text-[#4F46E5] dark:hover:text-[#F1F5FC] inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#4F46E5] dark:text-[#3982F6]' : ''}`} />
            <span className="hidden md:inline">Refresh</span>
          </button>

          {/* Export Report Button */}
          <button
            type="button"
            onClick={handleExportAnalytics}
            className="h-9 px-3.5 rounded-xl bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:to-[#6D28D9] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-200 shadow-sm shadow-indigo-500/20 dark:shadow-none hover:shadow-md hover:shadow-indigo-500/25 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* ROW 2: FOUR EQUAL KPI SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 items-stretch min-w-0">
        {isInitialLoading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-indigo-100/80 dark:border-[#263650] bg-white dark:bg-[#111C32] p-4 h-[106px] animate-pulse flex flex-col justify-between"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="h-3 w-20 rounded bg-slate-200 dark:bg-[#1D2D4A]" />
                    <div className="h-7 w-14 rounded bg-slate-200 dark:bg-[#1D2D4A]" />
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-[#1D2D4A]" />
                </div>
                <div className="h-4 w-24 rounded-full bg-slate-100 dark:bg-[#17243B]" />
              </div>
            ))
          : kpiCards.map((card) => {
              const Icon = card.icon;
              const isTooltipOpen = openTooltipKey === card.key;
              const showActivePill = totalScans > 0 && card.indicator;
              return (
                <div
                  key={card.key}
                  className={`relative bg-white dark:bg-[#111C32] rounded-2xl border border-indigo-100/85 dark:border-[#263650] ${card.hoverBorder} shadow-[0_2px_12px_-4px_rgba(37,99,235,0.06)] dark:shadow-none hover:shadow-[0_8px_24px_-8px_rgba(79,70,229,0.14)] transition-all duration-200 flex flex-col h-full min-w-0 overflow-visible group`}
                >
                  {/* Subtle Top Color Accent */}
                  <div className={`h-[3px] w-full shrink-0 rounded-t-2xl ${card.topBar}`} />

                  <div className="p-3.5 xl:p-4 flex-1 flex flex-col justify-between gap-2.5 min-w-0">
                    <div className="flex items-start justify-between gap-2.5 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider truncate">
                            {card.label}
                          </span>
                          <div className="relative shrink-0">
                            <button
                              type="button"
                              aria-label={`${card.label} info`}
                              onMouseEnter={() => setOpenTooltipKey(card.key)}
                              onMouseLeave={() => setOpenTooltipKey((prev) => (prev === card.key ? null : prev))}
                              onFocus={() => setOpenTooltipKey(card.key)}
                              onBlur={() => setOpenTooltipKey((prev) => (prev === card.key ? null : prev))}
                              className="text-slate-400 hover:text-[#4F46E5] dark:text-[#77869F] dark:hover:text-[#3982F6] transition-colors cursor-help flex items-center"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                            {isTooltipOpen && (
                              <div
                                role="tooltip"
                                className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-30 w-52 p-2.5 rounded-xl bg-slate-900 dark:bg-[#17243B] text-white text-[11px] leading-relaxed shadow-lg border border-slate-700/80 dark:border-[#263650] pointer-events-none"
                              >
                                {card.tooltip}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="text-2xl xl:text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-none mt-1.5 tabular-nums">
                          {card.value}
                        </div>
                      </div>

                      <div className={`w-9.5 h-9.5 rounded-xl ${card.iconBox} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105`}>
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-0.5 min-h-[22px]">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10.5px] font-semibold leading-tight ${
                          showActivePill ? card.pillClass : card.mutedPillClass
                        }`}
                      >
                        {card.indicator}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
      </div>

      {/* ROW 3: SCAM TRENDS & SCAM TYPES DISTRIBUTION SIDE BY SIDE */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-3.5 xl:gap-4 items-stretch min-w-0 min-h-0">
        {/* Left: Scam Trends Chart */}
        <section className="bg-white dark:bg-[#111C32] rounded-2xl border border-indigo-100/85 dark:border-[#263650] shadow-[0_2px_14px_-4px_rgba(37,99,235,0.06)] dark:shadow-none flex flex-col h-full min-h-[230px] lg:min-h-0 min-w-0 overflow-hidden">
          <div className="px-4 py-2.5 xl:px-5 border-b border-indigo-100/70 dark:border-[#263650] bg-[#FAFBFD] dark:bg-[#17243B]/60 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Scam Trends
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Threats detected over {dateRange.toLowerCase()}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50/80 dark:bg-[#111C32] border border-indigo-100 dark:border-[#263650] text-[11px] font-semibold text-[#4F46E5] dark:text-[#93C5FD]">
                <span className="w-2 h-2 rounded-full bg-linear-to-r from-[#2563EB] to-[#7C3AED]" />
                <span>Threats</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 xl:p-4 flex-1 min-h-0 flex flex-col justify-between min-w-0">
            {isInitialLoading ? (
              <div className="flex-1 rounded-xl bg-slate-50 dark:bg-[#0D172B] animate-pulse" />
            ) : filteredScans.length > 0 ? (
              <div className="w-full flex-1 min-h-0 flex flex-col justify-between gap-1.5 min-w-0 animate-chart-reveal">
                <div
                  ref={chartContainerRef}
                  className="relative w-full flex-1 min-h-[130px] min-w-0"
                  onMouseLeave={() => setHoveredPointIdx(null)}
                >
                  <svg
                    className="w-full h-full block overflow-visible"
                    viewBox={`0 0 ${chartSize.width} ${chartSize.height}`}
                    role="img"
                    aria-label="Scam trends line chart"
                  >
                    <defs>
                      <linearGradient id="scamTrendAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.24" />
                        <stop offset="60%" stopColor="#2563EB" stopOpacity="0.09" />
                        <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.01" />
                      </linearGradient>
                      <linearGradient id="scamTrendStrokeGradient" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#2563EB" />
                        <stop offset="50%" stopColor="#4F46E5" />
                        <stop offset="100%" stopColor="#7C3AED" />
                      </linearGradient>
                    </defs>

                    {/* Subtle Horizontal Grid Lines & Y-Axis Ticks */}
                    {trendData.bounds &&
                      trendData.yTicks.map((tickVal, idx) => {
                        const ratio = idx / (trendData.yTicks.length - 1);
                        const yPos = trendData.bounds.padTop + ratio * trendData.bounds.usableH;
                        return (
                          <g key={idx}>
                            <line
                              x1={trendData.bounds.padLeft}
                              y1={yPos}
                              x2={trendData.bounds.chartRight}
                              y2={yPos}
                              stroke="#E2E8F0"
                              strokeDasharray={idx === trendData.yTicks.length - 1 ? undefined : '4 4'}
                              className="dark:stroke-[#263650]"
                              strokeWidth="1"
                            />
                            <text
                              x={trendData.bounds.padLeft - 8}
                              y={yPos + 3.5}
                              textAnchor="end"
                              fontSize="10.5"
                              fontWeight="600"
                              className="font-sans fill-[#64748B] dark:fill-[#77869F] tabular-nums"
                            >
                              {tickVal}
                            </text>
                          </g>
                        );
                      })}

                    {/* Hover Crosshair Guide */}
                    {activeHoveredPoint && trendData.bounds && (
                      <line
                        x1={activeHoveredPoint.x}
                        y1={trendData.bounds.padTop}
                        x2={activeHoveredPoint.x}
                        y2={trendData.bounds.chartBottom}
                        stroke="#4F46E5"
                        strokeOpacity="0.45"
                        strokeDasharray="3 3"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Area Fill */}
                    {trendData.areaPath && (
                      <path d={trendData.areaPath} fill="url(#scamTrendAreaGradient)" />
                    )}

                    {/* Line Stroke */}
                    {trendData.linePath && (
                      <path
                        d={trendData.linePath}
                        fill="none"
                        stroke="url(#scamTrendStrokeGradient)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Interactive Data Points */}
                    {trendData.coords.map((pt, idx) => {
                      const isHovered = hoveredPointIdx === idx;
                      return (
                        <g
                          key={idx}
                          onMouseEnter={() => setHoveredPointIdx(idx)}
                          onFocus={() => setHoveredPointIdx(idx)}
                          onBlur={() => setHoveredPointIdx(null)}
                          tabIndex={0}
                          aria-label={`${pt.label}: ${pt.threats} threats out of ${pt.total} scans`}
                          className="cursor-pointer outline-none"
                        >
                          <circle cx={pt.x} cy={pt.y} r="15" fill="transparent" />
                          {isHovered && (
                            <circle cx={pt.x} cy={pt.y} r="8.5" fill="#4F46E5" fillOpacity="0.2" />
                          )}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 5 : 3.75}
                            fill="#4F46E5"
                            className="stroke-white dark:stroke-[#111C32] transition-all duration-150"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {/* Floating Tooltip */}
                  {activeHoveredPoint && (
                    <div
                      className="pointer-events-none absolute z-20 px-2.5 py-1.5 rounded-xl bg-slate-900/95 dark:bg-[#17243B] text-white border border-slate-700/80 dark:border-[#3982F6]/40 shadow-lg text-[11px] whitespace-nowrap -translate-x-1/2 -translate-y-full transition-all duration-100"
                      style={{
                        left: `${Math.min(Math.max((activeHoveredPoint.x / chartSize.width) * 100, 14), 86)}%`,
                        top: `${Math.max(activeHoveredPoint.y - 10, 28)}px`
                      }}
                    >
                      <div className="font-semibold text-slate-200">{activeHoveredPoint.fullDate}</div>
                      <div className="flex items-center gap-2 mt-0.5 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-bold text-[#93C5FD]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#60A5FA]" />
                          {activeHoveredPoint.threats} threat{activeHoveredPoint.threats === 1 ? '' : 's'}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-300">
                          {activeHoveredPoint.total} scan{activeHoveredPoint.total === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* X-Axis Date Labels */}
                <div className="flex justify-between text-[11px] font-medium text-[#64748B] dark:text-[#77869F] pl-7 pr-2 gap-1 shrink-0 tabular-nums">
                  {trendData.coords.map((pt, idx) => (
                    <span
                      key={idx}
                      className={`truncate transition-colors ${
                        hoveredPointIdx === idx ? 'text-[#4F46E5] dark:text-[#93C5FD] font-semibold' : ''
                      }`}
                    >
                      {pt.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              /* Polished Empty State */
              <div className="relative overflow-hidden flex-1 min-h-0 flex flex-col items-center justify-center text-center py-4 px-4 rounded-xl bg-linear-to-br from-[#F8FAFF] via-[#F3F5FF] to-[#F5F3FF] dark:bg-none dark:bg-[#0D172B] border border-indigo-100/80 dark:border-[#263650]">
                {/* Minimal Security/Analytics Illustration */}
                <svg
                  viewBox="0 0 260 72"
                  aria-hidden="true"
                  className="w-52 h-14 mb-2 text-[#4F46E5] dark:text-[#3982F6] pointer-events-none"
                >
                  <defs>
                    <linearGradient id="emptyTrendAreaClean" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[16, 36, 56].map((y) => (
                    <line
                      key={y}
                      x1="12"
                      y1={y}
                      x2="248"
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.14"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  ))}
                  <path
                    d="M 16 54 C 54 50, 74 34, 108 38 C 142 42, 166 20, 200 24 C 220 26, 234 18, 244 16 L 244 60 L 16 60 Z"
                    fill="url(#emptyTrendAreaClean)"
                  />
                  <path
                    d="M 16 54 C 54 50, 74 34, 108 38 C 142 42, 166 20, 200 24 C 220 26, 234 18, 244 16"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.45"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                  />
                  {[[16, 54], [108, 38], [200, 24], [244, 16]].map(([cx, cy], idx) => (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r="3"
                      className="fill-[#4F46E5] dark:fill-[#3982F6] stroke-white dark:stroke-[#0D172B]"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>

                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC]">
                  No scan data available yet
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A1AEC3] mt-1 max-w-xs leading-snug">
                  Run a URL, message, phone, or QR scan to visualize threat trends over time.
                </p>
                {onNavigateToScan && (
                  <button
                    type="button"
                    onClick={onNavigateToScan}
                    className="mt-3 h-9 px-4 rounded-xl bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm shadow-indigo-500/20 dark:shadow-none hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <Scan className="w-3.5 h-3.5" />
                    <span>Start a Scan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right: Scam Types Distribution */}
        <section className="bg-white dark:bg-[#111C32] rounded-2xl border border-indigo-100/85 dark:border-[#263650] shadow-[0_2px_14px_-4px_rgba(37,99,235,0.06)] dark:shadow-none flex flex-col h-full min-h-[230px] lg:min-h-0 min-w-0 overflow-hidden">
          <div className="px-4 py-2.5 xl:px-5 border-b border-indigo-100/70 dark:border-[#263650] bg-[#FAFBFD] dark:bg-[#17243B]/60 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Scam Types Distribution
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Breakdown across threat categories
              </p>
            </div>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-[#111C32] border border-indigo-100 dark:border-[#263650] text-[#4F46E5] dark:text-[#818CF8] flex items-center justify-center shrink-0">
              <PieChart className="w-4 h-4" />
            </div>
          </div>

          <div className="p-3.5 xl:p-4 flex-1 min-h-0 flex flex-col justify-center min-w-0">
            {isInitialLoading ? (
              <div className="flex-1 rounded-xl bg-slate-50 dark:bg-[#0D172B] animate-pulse" />
            ) : distributionData.total > 0 ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 xl:gap-5 min-w-0">
                {/* Donut Chart */}
                <div className="relative w-32 h-32 xl:w-36 xl:h-36 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" role="img" aria-label="Scam types donut chart">
                    <circle
                      cx="50"
                      cy="50"
                      r={DONUT_RADIUS}
                      stroke="#EEF2FF"
                      className="dark:stroke-[#263650]"
                      strokeWidth="13"
                      fill="none"
                    />
                    {distributionData.slices.map((slice) =>
                      slice.count > 0 ? (
                        <circle
                          key={slice.key}
                          cx="50"
                          cy="50"
                          r={DONUT_RADIUS}
                          stroke={slice.color}
                          strokeWidth={hoveredSliceKey === slice.key ? 16 : 13}
                          strokeDasharray={slice.dashArray}
                          strokeDashoffset={slice.dashOffset}
                          fill="none"
                          className="transition-all duration-200 cursor-pointer"
                          onMouseEnter={() => setHoveredSliceKey(slice.key)}
                          onMouseLeave={() => setHoveredSliceKey(null)}
                        />
                      ) : null
                    )}
                  </svg>

                  {/* Center Label */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-[70px] h-[70px] xl:w-20 xl:h-20 rounded-full bg-white dark:bg-[#111C32] flex flex-col items-center justify-center text-center px-1">
                      {activeHoveredSlice ? (
                        <>
                          <span className="text-[9px] font-bold text-[#4F46E5] dark:text-[#93C5FD] uppercase tracking-wider truncate max-w-[66px]">
                            {activeHoveredSlice.key}
                          </span>
                          <span className="text-base xl:text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5FC] leading-tight tabular-nums">
                            {activeHoveredSlice.count}
                          </span>
                          <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#A1AEC3] tabular-nums">
                            {activeHoveredSlice.pct}%
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[9.5px] font-semibold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider leading-tight">
                            Threats
                          </span>
                          <span className="text-lg xl:text-xl font-extrabold text-[#0F172A] dark:text-[#F1F5FC] leading-tight tabular-nums mt-0.5">
                            {distributionData.total}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Category Legends */}
                <div className="w-full sm:flex-1 min-w-0 max-w-[260px] space-y-1.5">
                  {distributionData.slices.map((slice) => (
                    <div
                      key={slice.key}
                      onMouseEnter={() => setHoveredSliceKey(slice.key)}
                      onMouseLeave={() => setHoveredSliceKey(null)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs transition-colors duration-150 cursor-default ${
                        hoveredSliceKey === slice.key
                          ? 'bg-[#EEF2FF] dark:bg-[#1D2D4A] border-indigo-300 dark:border-[#6554F5]'
                          : 'bg-[#F8FAFF] dark:bg-[#17243B] border-indigo-100/70 dark:border-[#263650]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${slice.dotClass}`} />
                          <span className="font-semibold text-[#1E293B] dark:text-[#F1F5FC] truncate text-[11.5px]">
                            {slice.key}
                          </span>
                        </div>
                        <span className="font-semibold text-[#0F172A] dark:text-[#F1F5FC] tabular-nums shrink-0 text-[11.5px]">
                          {slice.count}{' '}
                          <span className="text-[#64748B] dark:text-[#A1AEC3] font-medium">({slice.pct}%)</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Compact Attractive Empty State (No oversized empty chart) */
              <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center p-4 rounded-xl bg-linear-to-br from-[#F8FAFF] via-[#F4F6FF] to-[#F5F3FF] dark:bg-none dark:bg-[#0D172B] border border-indigo-100/80 dark:border-[#263650]">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-[#17243B] border border-indigo-100 dark:border-[#263650] text-[#4F46E5] dark:text-[#818CF8] flex items-center justify-center mb-2.5">
                  <PieChart className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC]">
                  No threats categorized yet
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A1AEC3] mt-1 max-w-xs leading-snug">
                  Category distributions appear when suspicious or dangerous scans are detected.
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                  {CATEGORY_CONFIG.map((cat) => (
                    <span
                      key={cat.key}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white dark:bg-[#17243B] border border-indigo-100/80 dark:border-[#263650] text-[10.5px] font-medium text-slate-600 dark:text-[#A1AEC3]"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${cat.dotClass}`} />
                      {cat.key}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ROW 4: DETECTION SOURCES & RECENT ACTIVITY TABLE */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] gap-3.5 xl:gap-4 items-stretch min-w-0 min-h-0">
        {/* Left: Detection Sources */}
        <section className="bg-white dark:bg-[#111C32] rounded-2xl p-3.5 xl:p-4 border border-indigo-100/85 dark:border-[#263650] shadow-[0_2px_14px_-4px_rgba(37,99,235,0.06)] dark:shadow-none flex flex-col justify-between gap-2.5 h-full min-h-0 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Detection Sources
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Scan volume across {totalScans} {totalScans === 1 ? 'record' : 'records'}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-lg bg-[#F5F7FF] dark:bg-[#17243B] border border-indigo-100 dark:border-[#263650] text-[10.5px] font-semibold text-[#4F46E5] dark:text-[#A1AEC3] shrink-0">
              4 Channels
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5 min-w-0">
            {detectionSources.map((src) => {
              const Icon = src.icon;
              return (
                <div key={src.label} className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between text-xs gap-2 min-w-0">
                    <span className="flex items-center gap-2 font-semibold text-[#1E293B] dark:text-[#F1F5FC] min-w-0">
                      <span className={`w-6.5 h-6.5 rounded-lg border flex items-center justify-center shrink-0 ${src.iconBg}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate text-xs">{src.label}</span>
                    </span>
                    <span className="font-semibold text-[#0F172A] dark:text-[#F1F5FC] tabular-nums shrink-0 text-[11.5px]">
                      {src.count}{' '}
                      <span className="text-[#64748B] dark:text-[#A1AEC3] font-medium">
                        ({src.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className={`w-full h-2 rounded-full ${src.trackBg} overflow-hidden border border-indigo-100/40 dark:border-[#263650]`}>
                    <div
                      className={`${src.barClass} h-full rounded-full transition-all duration-500`}
                      style={{ width: `${src.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Recent Activity Table */}
        <section className="bg-white dark:bg-[#111C32] rounded-2xl border border-indigo-100/85 dark:border-[#263650] shadow-[0_2px_14px_-4px_rgba(37,99,235,0.06)] dark:shadow-none flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
          <div className="px-4 py-2.5 xl:px-4.5 border-b border-indigo-100/70 dark:border-[#263650] bg-[#FAFBFD] dark:bg-[#17243B]/60 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Recent Activity
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Latest scan verdicts and risk assessments
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onViewHistory && (
                <button
                  type="button"
                  onClick={onViewHistory}
                  className="text-xs font-semibold text-[#4F46E5] dark:text-[#60A5FA] hover:text-[#2563EB] dark:hover:text-[#93C5FD] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col overflow-auto dashboard-scroll min-w-0">
            {isInitialLoading ? (
              <div className="p-4 space-y-2.5">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="h-9 rounded-lg bg-slate-100 dark:bg-[#17243B] animate-pulse" />
                ))}
              </div>
            ) : recentActivity.length > 0 ? (
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[540px]">
                  <thead>
                    <tr className="border-b border-indigo-100/70 dark:border-[#263650] bg-[#F8FAFF]/70 dark:bg-[#17243B]/40 text-[10.5px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#77869F]">
                      <th className="py-2 pl-4 pr-2">Scan Type</th>
                      <th className="py-2 px-2">Scanned Item</th>
                      <th className="py-2 px-2">Risk Level</th>
                      <th className="py-2 px-2">Verdict</th>
                      <th className="py-2 px-2">Date</th>
                      <th className="py-2 pl-2 pr-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100/60 dark:divide-[#263650]/70 text-xs">
                    {recentActivity.map((item) => {
                      const typeInfo = getScanTypeDisplay(item.type);
                      const TypeIcon = typeInfo.icon;
                      const verdictMeta = getNormalizedVerdictMeta(item);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[#F6F8FF]/90 dark:hover:bg-[#17243B]/60 transition-colors"
                        >
                          <td className="py-2 pl-4 pr-2 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${typeInfo.pillClass}`}
                            >
                              <TypeIcon className="w-3 h-3 shrink-0" />
                              <span>{typeInfo.label}</span>
                            </span>
                          </td>
                          <td className="py-2 px-2 max-w-[180px]">
                            <div
                              title={item.content}
                              className="font-medium text-[#0F172A] dark:text-[#F1F5FC] truncate"
                            >
                              {item.content}
                            </div>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap tabular-nums">
                            <div className="flex items-center gap-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${verdictMeta.dotClass}`} />
                              <span className={`font-bold ${verdictMeta.riskTextClass}`}>
                                {verdictMeta.score}/100
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${verdictMeta.badgeClass}`}
                            >
                              {verdictMeta.label}
                            </span>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap text-[11px] text-[#64748B] dark:text-[#A1AEC3] tabular-nums">
                            {formatCompactDate(item)}
                          </td>
                          <td className="py-2 pl-2 pr-4 whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={() => setActiveDetailScan(item)}
                              aria-label={`Inspect scan ${item.content}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-indigo-100 dark:border-[#263650] bg-white dark:bg-[#17243B] hover:bg-indigo-50 dark:hover:bg-[#1D2D4A] hover:border-indigo-200 text-[11px] font-semibold text-[#4F46E5] dark:text-[#93C5FD] transition-colors cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 m-3 rounded-xl bg-linear-to-br from-[#F8FAFF] via-[#F4F6FF] to-[#F5F3FF]/80 dark:bg-none dark:bg-[#0D172B] border border-indigo-100/80 dark:border-[#263650]">
                <div className="w-9.5 h-9.5 rounded-xl bg-indigo-50 dark:bg-[#17243B] border border-indigo-100 dark:border-[#263650] text-[#4F46E5] dark:text-[#818CF8] flex items-center justify-center mb-2">
                  <Activity className="w-4.5 h-4.5" />
                </div>
                <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC]">
                  No recent activity
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] mt-0.5 max-w-xs leading-snug">
                  Verdicts, risk scores, and timestamps will appear here once you run a scan.
                </p>
                {onNavigateToScan && (
                  <button
                    type="button"
                    onClick={onNavigateToScan}
                    className="mt-2.5 h-8 px-3.5 rounded-xl bg-white dark:bg-[#17243B] border border-indigo-200 dark:border-[#263650] text-[#4F46E5] dark:text-[#93C5FD] text-xs font-semibold hover:bg-indigo-50 dark:hover:bg-[#1D2D4A] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Scan className="w-3.5 h-3.5" />
                    <span>Start a Scan</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* SCAN INSPECTION MODAL */}
      {activeDetailScan && (() => {
        const meta = getNormalizedVerdictMeta(activeDetailScan);
        const typeInfo = getScanTypeDisplay(activeDetailScan.type);
        const TypeIcon = typeInfo.icon;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111C32] border border-indigo-100 dark:border-[#263650] shadow-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-indigo-100/80 dark:border-[#263650] bg-[#FAFBFD] dark:bg-[#17243B] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${typeInfo.pillClass}`}>
                    <TypeIcon className="w-3.5 h-3.5" />
                    <span>{typeInfo.label}</span>
                  </span>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-bold ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDetailScan(null)}
                  aria-label="Close scan details"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1D2D4A] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#77869F]">
                      Scanned Content
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeDetailScan.content || '');
                        setCopiedId(true);
                        setTimeout(() => setCopiedId(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-[#93C5FD] hover:underline cursor-pointer"
                    >
                      {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFF] dark:bg-[#0D172B] border border-indigo-100/80 dark:border-[#263650] text-xs font-mono text-[#0F172A] dark:text-[#F1F5FC] break-all max-h-24 overflow-y-auto">
                    {activeDetailScan.content}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#F8FAFF] dark:bg-[#17243B] border border-indigo-100/70 dark:border-[#263650]">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#77869F]">
                      Risk Score
                    </span>
                    <div className={`text-lg font-extrabold mt-0.5 tabular-nums ${meta.riskTextClass}`}>
                      {meta.score}/100 ({meta.riskLabel})
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F8FAFF] dark:bg-[#17243B] border border-indigo-100/70 dark:border-[#263650]">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#77869F]">
                      Timestamp
                    </span>
                    <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] mt-1.5 tabular-nums">
                      {formatCompactDate(activeDetailScan)}
                    </div>
                  </div>
                </div>

                {Array.isArray(activeDetailScan.indicators) && activeDetailScan.indicators.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#77869F] block mb-1.5">
                      Key Signals
                    </span>
                    <ul className="space-y-1.5">
                      {activeDetailScan.indicators.slice(0, 4).map((ind, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-700 dark:text-[#CBD5E1] flex items-start gap-2"
                        >
                          <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${meta.dotClass}`} />
                          <span>{ind}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-2 border-t border-indigo-100/70 dark:border-[#263650] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveDetailScan(null)}
                    className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-[#263650] text-xs font-semibold text-slate-600 dark:text-[#A1AEC3] hover:bg-slate-50 dark:hover:bg-[#17243B] transition cursor-pointer"
                  >
                    Close
                  </button>
                  {onInspectScan && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeDetailScan;
                        setActiveDetailScan(null);
                        onInspectScan(target);
                      }}
                      className="h-9 px-4 rounded-xl bg-linear-to-r from-[#2563EB] to-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition"
                    >
                      <span>Open in Scan History</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export { AnalyticsView as AnalyticsDashboard };

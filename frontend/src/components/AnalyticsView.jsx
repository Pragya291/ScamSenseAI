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
  TrendingUp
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
    color: '#3867F0',
    darkColor: '#60A5FA',
    dotClass: 'bg-[#3867F0] dark:bg-[#60A5FA]',
    badgeClass: 'bg-[#3867F0]/10 text-[#2952CC] border-[#3867F0]/25 dark:bg-[#17243B] dark:text-[#60A5FA] dark:border-[#3867F0]/40'
  },
  {
    key: 'OTP Fraud',
    color: '#7138E8',
    darkColor: '#A78BFA',
    dotClass: 'bg-[#7138E8] dark:bg-[#A78BFA]',
    badgeClass: 'bg-[#7138E8]/10 text-[#5B26CC] border-[#7138E8]/25 dark:bg-[#1D1B3A] dark:text-[#A78BFA] dark:border-[#7138E8]/40'
  },
  {
    key: 'Investment Scams',
    color: '#F2A629',
    darkColor: '#FBBF24',
    dotClass: 'bg-[#F2A629] dark:bg-[#FBBF24]',
    badgeClass: 'bg-[#F2A629]/12 text-[#B47009] border-[#F2A629]/30 dark:bg-[#271E14] dark:text-[#FBBF24] dark:border-[#F2A629]/40'
  },
  {
    key: 'Malware',
    color: '#E5485D',
    darkColor: '#FB7185',
    dotClass: 'bg-[#E5485D] dark:bg-[#FB7185]',
    badgeClass: 'bg-[#E5485D]/10 text-[#B92238] border-[#E5485D]/25 dark:bg-[#2A1520] dark:text-[#FB7185] dark:border-[#E5485D]/40'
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
        'bg-[#E5485D]/10 text-[#B92238] border-[#E5485D]/30 dark:bg-[#2A1520] dark:text-[#FB7185] dark:border-[#E5485D]/45',
      dotClass: 'bg-[#E5485D] dark:bg-[#FB7185]',
      riskTextClass: 'text-[#C82840] dark:text-[#FB7185]',
      barColor: '#E5485D'
    };
  }
  if (isSuspiciousScan(scan)) {
    return {
      label: 'Suspicious',
      riskLabel: 'Medium',
      score,
      badgeClass:
        'bg-[#F2A629]/12 text-[#B47009] border-[#F2A629]/30 dark:bg-[#271E14] dark:text-[#FBBF24] dark:border-[#F2A629]/45',
      dotClass: 'bg-[#F2A629] dark:bg-[#FBBF24]',
      riskTextClass: 'text-[#B47009] dark:text-[#FBBF24]',
      barColor: '#F2A629'
    };
  }
  return {
    label: 'Safe',
    riskLabel: 'Low',
    score,
    badgeClass:
      'bg-[#16A77A]/10 text-[#0F7E5C] border-[#16A77A]/30 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#16A77A]/45',
    dotClass: 'bg-[#16A77A] dark:bg-[#34D399]',
    riskTextClass: 'text-[#0F7E5C] dark:text-[#34D399]',
    barColor: '#16A77A'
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
  const [chartSize, setChartSize] = useState({ width: 520, height: 140 });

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

  const hasTrendChart = !(loading && scans.length === 0) && filteredScans.length > 0;

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(105, Math.floor(rect.height));
      setChartSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    }
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(105, Math.floor(entry.contentRect.height));
        setChartSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasTrendChart]);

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
        barClass: 'bg-linear-to-r from-[#3867F0] to-[#60A5FA] dark:from-[#3867F0] dark:to-[#60A5FA]',
        iconBg: 'bg-[#3867F0]/10 text-[#3867F0] border-[#3867F0]/25 dark:bg-[#17243B] dark:text-[#60A5FA] dark:border-[#3867F0]/40',
        trackBg: 'bg-[#3867F0]/10 dark:bg-[#101B30]',
        icon: ExternalLink
      },
      {
        label: 'Message & Email',
        count: counts.message,
        pct: pct(counts.message),
        barClass: 'bg-linear-to-r from-[#5452EC] to-[#7138E8] dark:from-[#6554F5] dark:to-[#A78BFA]',
        iconBg: 'bg-[#5452EC]/10 text-[#5452EC] border-[#5452EC]/25 dark:bg-[#17243B] dark:text-[#818CF8] dark:border-[#5452EC]/40',
        trackBg: 'bg-[#5452EC]/10 dark:bg-[#101B30]',
        icon: MessageSquare
      },
      {
        label: 'QR Code',
        count: counts.qr,
        pct: pct(counts.qr),
        barClass: 'bg-linear-to-r from-[#7138E8] to-[#A855F7] dark:from-[#7138E8] dark:to-[#C084FC]',
        iconBg: 'bg-[#7138E8]/10 text-[#7138E8] border-[#7138E8]/25 dark:bg-[#1D1B3A] dark:text-[#A78BFA] dark:border-[#7138E8]/40',
        trackBg: 'bg-[#7138E8]/10 dark:bg-[#101B30]',
        icon: QrCode
      },
      {
        label: 'Phone & Media',
        count: counts.phone,
        pct: pct(counts.phone),
        barClass: 'bg-linear-to-r from-[#16A77A] to-[#34D399] dark:from-[#16A77A] dark:to-[#34D399]',
        iconBg: 'bg-[#16A77A]/10 text-[#16A77A] border-[#16A77A]/25 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#16A77A]/40',
        trackBg: 'bg-[#16A77A]/10 dark:bg-[#101B30]',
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
      trendBadge: hasPriorComparison
        ? computeDeltaText(totalScans, priorScans.length)
        : totalScans > 0
        ? dateRange
        : null,
      emptyHint: 'No scans in period',
      icon: BarChart3,
      cardBg: 'bg-linear-to-br from-white via-[#F6F9FF] to-[#EBF2FF] dark:bg-none dark:bg-[#111C32]',
      cardBorder: 'border-[#3867F0]/25 hover:border-[#3867F0]/55 dark:border-[#263650] dark:hover:border-[#3867F0]/65',
      topBar: 'bg-linear-to-r from-[#3867F0] via-[#5452EC] to-[#7138E8]',
      iconBox:
        'bg-[#3867F0]/12 text-[#3867F0] border border-[#3867F0]/25 shadow-[0_4px_12px_-3px_rgba(56,103,240,0.24)] dark:bg-[#3867F0]/20 dark:text-[#60A5FA] dark:border-[#3867F0]/40 dark:shadow-none',
      pillClass:
        'bg-[#3867F0]/10 text-[#2952CC] border-[#3867F0]/25 dark:bg-[#17243B] dark:text-[#93C5FD] dark:border-[#3867F0]/40',
      hoverShadow: 'hover:shadow-[0_10px_24px_-8px_rgba(56,103,240,0.2)]'
    },
    {
      key: 'threats',
      label: 'Threats Detected',
      value: threatsDetected.toLocaleString(),
      tooltip: 'Scans classified as Dangerous / High Risk (risk score ≥ 70 or confirmed scam indicators).',
      trendBadge: hasPriorComparison
        ? computeDeltaText(threatsDetected, priorThreats)
        : totalScans > 0
        ? `${threatRate}% of scans`
        : null,
      emptyHint: 'No threats detected',
      icon: ShieldAlert,
      cardBg: 'bg-linear-to-br from-white via-[#FFF9FA] to-[#FFECEF] dark:bg-none dark:bg-[#111C32]',
      cardBorder: 'border-[#E5485D]/25 hover:border-[#E5485D]/55 dark:border-[#263650] dark:hover:border-[#E5485D]/65',
      topBar: 'bg-linear-to-r from-[#E5485D] via-[#EF5B6F] to-[#FB7185]',
      iconBox:
        'bg-[#E5485D]/12 text-[#E5485D] border border-[#E5485D]/25 shadow-[0_4px_12px_-3px_rgba(229,72,93,0.24)] dark:bg-[#E5485D]/20 dark:text-[#FB7185] dark:border-[#E5485D]/40 dark:shadow-none',
      pillClass:
        'bg-[#E5485D]/10 text-[#B92238] border-[#E5485D]/25 dark:bg-[#2A1520] dark:text-[#FB7185] dark:border-[#E5485D]/40',
      hoverShadow: 'hover:shadow-[0_10px_24px_-8px_rgba(229,72,93,0.2)]'
    },
    {
      key: 'suspicious',
      label: 'Suspicious',
      value: suspiciousCount.toLocaleString(),
      tooltip: 'Scans flagged for caution due to anomalous patterns or medium-risk signals (score 35–69).',
      trendBadge: hasPriorComparison
        ? computeDeltaText(suspiciousCount, priorSuspicious)
        : totalScans > 0
        ? `${suspiciousRate}% of scans`
        : null,
      emptyHint: 'No flagged items',
      icon: AlertTriangle,
      cardBg: 'bg-linear-to-br from-white via-[#FFFDF5] to-[#FEF4DC] dark:bg-none dark:bg-[#111C32]',
      cardBorder: 'border-[#F2A629]/28 hover:border-[#F2A629]/60 dark:border-[#263650] dark:hover:border-[#F2A629]/65',
      topBar: 'bg-linear-to-r from-[#F2A629] via-[#F59E0B] to-[#FBBF24]',
      iconBox:
        'bg-[#F2A629]/14 text-[#D98806] border border-[#F2A629]/30 shadow-[0_4px_12px_-3px_rgba(242,166,41,0.24)] dark:bg-[#F2A629]/20 dark:text-[#FBBF24] dark:border-[#F2A629]/40 dark:shadow-none',
      pillClass:
        'bg-[#F2A629]/12 text-[#B47009] border-[#F2A629]/30 dark:bg-[#271E14] dark:text-[#FBBF24] dark:border-[#F2A629]/40',
      hoverShadow: 'hover:shadow-[0_10px_24px_-8px_rgba(242,166,41,0.2)]'
    },
    {
      key: 'safe',
      label: 'Safe',
      value: safeCount.toLocaleString(),
      tooltip: 'Scans verified as Safe with low risk and no critical threat signals (risk score < 35).',
      trendBadge: hasPriorComparison
        ? computeDeltaText(safeCount, priorSafe)
        : totalScans > 0
        ? `${safeRate}% of scans`
        : null,
      emptyHint: 'Awaiting scan data',
      icon: ShieldCheck,
      cardBg: 'bg-linear-to-br from-white via-[#F5FEFA] to-[#E6FAF2] dark:bg-none dark:bg-[#111C32]',
      cardBorder: 'border-[#16A77A]/25 hover:border-[#16A77A]/55 dark:border-[#263650] dark:hover:border-[#16A77A]/65',
      topBar: 'bg-linear-to-r from-[#16A77A] via-[#10B981] to-[#34D399]',
      iconBox:
        'bg-[#16A77A]/12 text-[#16A77A] border border-[#16A77A]/25 shadow-[0_4px_12px_-3px_rgba(22,167,122,0.24)] dark:bg-[#16A77A]/20 dark:text-[#34D399] dark:border-[#16A77A]/40 dark:shadow-none',
      pillClass:
        'bg-[#16A77A]/10 text-[#0F7E5C] border-[#16A77A]/25 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#16A77A]/40',
      hoverShadow: 'hover:shadow-[0_10px_24px_-8px_rgba(22,167,122,0.2)]'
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
      {/* ROW 1: PAGE HEADER + SUBTLE CONNECTION NOTIFICATION */}
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9.5 h-9.5 rounded-xl bg-linear-to-tr from-[#3867F0] via-[#5452EC] to-[#7138E8] text-white flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(56,103,240,0.42)] dark:shadow-none ring-1 ring-white/25 shrink-0">
              <BarChart3 className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-[#0B1324] dark:text-[#F1F5FC] tracking-tight leading-tight">
                Analytics
              </h1>
              <p className="text-[11.5px] text-[#475569] dark:text-[#94A3B8] leading-snug truncate">
                Overview of scan volume, threat detections, and risk trends.
              </p>
            </div>
          </div>

          {/* Right Header Controls: Date Filter, Refresh, Export Report */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
            {/* Date-Range Selector */}
            <div className="relative shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#3867F0] dark:text-[#60A5FA] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                aria-label="Select date range"
                className="appearance-none h-8.5 pl-8 pr-7 rounded-xl border border-[#3867F0]/20 dark:border-[#263650] bg-white dark:bg-[#17243B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] shadow-[0_1px_4px_-1px_rgba(56,103,240,0.08)] dark:shadow-none hover:border-[#3867F0]/45 dark:hover:border-[#3867F0]/60 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#3867F0]/25 focus:border-[#3867F0] dark:focus-visible:ring-[#7138E8]/35 dark:focus:border-[#7138E8] cursor-pointer transition-all duration-150"
              >
                <option value="Last 7 Days">Last 7 Days</option>
                <option value="Last 30 Days">Last 30 Days</option>
                <option value="Last 90 Days">Last 90 Days</option>
                <option value="All Time">All Time</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-[#A1AEC3] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Refresh analytics"
              title="Refresh Analytics"
              className="h-8.5 px-3 rounded-xl border border-[#3867F0]/20 dark:border-[#263650] bg-white dark:bg-[#17243B] hover:bg-[#EEF4FF]/70 dark:hover:bg-[#1D2D4A] hover:border-[#3867F0]/45 dark:hover:border-[#3867F0]/60 text-slate-700 dark:text-[#CBD5E1] hover:text-[#3867F0] dark:hover:text-white shadow-[0_1px_4px_-1px_rgba(56,103,240,0.08)] dark:shadow-none inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3867F0]/30 shrink-0 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isRefreshing ? 'animate-spin text-[#3867F0] dark:text-[#60A5FA]' : ''}`} />
              <span className="hidden md:inline">Refresh</span>
            </button>

            {/* Export Report Button */}
            <button
              type="button"
              onClick={handleExportAnalytics}
              className="h-8.5 px-3.5 rounded-xl bg-linear-to-r from-[#3867F0] via-[#5452EC] to-[#7138E8] hover:from-[#2B58DF] hover:to-[#622CD4] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 shadow-[0_6px_16px_-4px_rgba(56,103,240,0.42)] hover:shadow-[0_8px_20px_-4px_rgba(113,56,232,0.48)] hover:-translate-y-px active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7138E8]/50 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Export Report</span>
            </button>
          </div>
        </div>

        {/* Subtle Connection Status Notification Area */}
        {(activeErrorMessage || analyticsSynced) && (
          <div
            role="status"
            aria-live="polite"
            className={`px-3 py-1 rounded-lg border text-[11px] flex items-center justify-between gap-2 min-w-0 transition-colors ${
              activeErrorMessage
                ? 'bg-white/80 dark:bg-[#111C32]/90 border-[#F2A629]/30 dark:border-[#263650] text-slate-600 dark:text-[#A1AEC3]'
                : 'bg-[#16A77A]/8 dark:bg-[#0F2622]/60 border-[#16A77A]/25 dark:border-[#16A77A]/35 text-[#0F7E5C] dark:text-[#34D399]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  activeErrorMessage ? 'bg-[#F2A629]' : 'bg-[#16A77A] dark:bg-[#34D399]'
                }`}
              />
              <span className="truncate font-medium">
                {activeErrorMessage
                  ? 'Offline mode — displaying local scan analytics.'
                  : 'Connected — live telemetry synced with ScamSense engine.'}
              </span>
            </div>
            {activeErrorMessage && (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="text-[#3867F0] dark:text-[#60A5FA] font-semibold hover:underline cursor-pointer focus-visible:outline-none focus-visible:underline"
                >
                  Retry
                </button>
                <button
                  type="button"
                  aria-label="Dismiss connection notice"
                  onClick={() => setDismissedError(true)}
                  className="text-slate-400 hover:text-slate-600 dark:text-[#77869F] dark:hover:text-[#F1F5FC] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ROW 2: FOUR EQUAL KPI SUMMARY CARDS (~110-120px) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-3.5 items-stretch min-w-0">
        {isInitialLoading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-indigo-100/80 dark:border-[#263650] bg-white dark:bg-[#111C32] px-4 py-3 animate-pulse flex flex-col justify-between gap-2 min-h-[108px] lg:h-[112px]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="h-3 w-20 rounded bg-slate-200 dark:bg-[#1D2D4A]" />
                    <div className="h-7 w-14 rounded bg-slate-200 dark:bg-[#1D2D4A]" />
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-[#1D2D4A] shrink-0" />
                </div>
                <div className="h-4 w-24 rounded-full bg-slate-100 dark:bg-[#17243B]" />
              </div>
            ))
          : kpiCards.map((card) => {
              const Icon = card.icon;
              const isTooltipOpen = openTooltipKey === card.key;
              return (
                <div
                  key={card.key}
                  className={`relative ${card.cardBg} rounded-2xl border ${card.cardBorder} shadow-[0_2px_14px_-4px_rgba(15,23,42,0.06)] dark:shadow-none ${card.hoverShadow} hover:-translate-y-0.5 transition-all duration-200 flex flex-col min-h-[108px] lg:h-[112px] min-w-0 overflow-visible group`}
                >
                  {/* Subtle Top Gradient Accent */}
                  <div className={`h-[3px] w-full shrink-0 rounded-t-2xl ${card.topBar}`} />

                  <div className="px-4 py-2.5 flex-1 flex flex-col justify-between gap-1 min-w-0">
                    <div className="flex items-start justify-between gap-2.5 min-w-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[11px] font-bold text-[#475569] dark:text-[#94A3B8] uppercase tracking-[0.06em] truncate leading-none">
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
                              className="text-slate-400 hover:text-[#3867F0] dark:text-[#77869F] dark:hover:text-[#60A5FA] transition-colors cursor-help flex items-center focus-visible:outline-none focus-visible:text-[#3867F0]"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                            {isTooltipOpen && (
                              <div
                                role="tooltip"
                                className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-30 w-52 p-2.5 rounded-xl bg-slate-900 dark:bg-[#17243B] text-white text-[11px] leading-relaxed shadow-xl border border-slate-700/80 dark:border-[#263650] pointer-events-none"
                              >
                                {card.tooltip}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="text-[30px] xl:text-[32px] font-extrabold text-[#0B1324] dark:text-[#F1F5FC] tracking-tight leading-none mt-1 tabular-nums">
                          {card.value}
                        </div>
                      </div>

                      <div className={`w-9.5 h-9.5 rounded-xl ${card.iconBox} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-2`}>
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                    </div>

                    <div className="flex items-center min-h-[20px]">
                      {card.trendBadge ? (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10.5px] font-semibold leading-tight whitespace-nowrap ${card.pillClass}`}
                        >
                          {card.trendBadge}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#64748B]/90 dark:text-[#77869F] leading-none truncate">
                          {card.emptyHint}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
      </div>

      {/* ROW 3: SCAM TRENDS (60%) & SCAM TYPES DISTRIBUTION (40%) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3 xl:gap-3.5 items-stretch min-w-0 min-h-0">
        {/* Left: Scam Trends Chart */}
        <section className="bg-linear-to-br from-white via-[#F9FBFF] to-[#F1F4FF]/80 dark:bg-none dark:bg-[#111C32] rounded-2xl border border-[#3867F0]/18 dark:border-[#263650] hover:border-[#3867F0]/35 dark:hover:border-[#3867F0]/50 shadow-[0_4px_20px_-6px_rgba(56,103,240,0.1)] dark:shadow-none transition-all duration-200 flex flex-col h-full min-w-0 min-h-0 overflow-hidden">
          <div className="px-4 py-2 border-b border-indigo-100/80 dark:border-[#263650] bg-linear-to-r from-[#F8FAFF] via-[#F4F6FF] to-[#F7F3FF] dark:bg-none dark:bg-[#17243B]/70 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold text-[#0B1324] dark:text-[#F1F5FC] truncate leading-tight">
                Scam Trends
              </h3>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate leading-tight mt-0.5">
                Threats detected over {dateRange.toLowerCase()}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#111C32] border border-[#3867F0]/20 dark:border-[#263650] text-[10.5px] font-semibold text-[#3867F0] dark:text-[#93C5FD] shadow-2xs dark:shadow-none whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-linear-to-r from-[#3867F0] to-[#7138E8]" />
                <span>Threats</span>
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 flex-1 flex flex-col justify-center min-w-0 min-h-0">
            {isInitialLoading ? (
              <div className="h-full min-h-[125px] rounded-xl bg-slate-50 dark:bg-[#0D172B] animate-pulse" />
            ) : filteredScans.length > 0 ? (
              <div className="w-full flex-1 flex flex-col justify-between gap-1.5 min-w-0 min-h-0 animate-chart-reveal rounded-xl bg-linear-to-b from-[#FAFBFF] to-[#F3F6FF]/70 dark:bg-none dark:bg-[#0D172B]/90 border border-indigo-100/75 dark:border-[#263650]/80 px-2.5 py-2">
                <div
                  ref={chartContainerRef}
                  className="relative w-full min-h-[105px] flex-1 min-w-0 min-h-0"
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
                        <stop offset="0%" stopColor="#3867F0" stopOpacity="0.28" />
                        <stop offset="55%" stopColor="#7138E8" stopOpacity="0.12" />
                        <stop offset="100%" stopColor="#7138E8" stopOpacity="0.01" />
                      </linearGradient>
                      <linearGradient id="scamTrendStrokeGradient" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#3867F0" />
                        <stop offset="50%" stopColor="#5452EC" />
                        <stop offset="100%" stopColor="#7138E8" />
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
                        stroke="#7138E8"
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
                            <circle cx={pt.x} cy={pt.y} r="9" fill="#7138E8" fillOpacity="0.22" />
                          )}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 5 : 3.75}
                            fill="#3867F0"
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
                      className="pointer-events-none absolute z-20 px-2.5 py-1.5 rounded-xl bg-[#0B1324]/95 dark:bg-[#17243B] text-white border border-[#3867F0]/40 shadow-xl text-[11px] whitespace-nowrap -translate-x-1/2 -translate-y-full transition-all duration-150"
                      style={{
                        left: `${Math.min(Math.max((activeHoveredPoint.x / chartSize.width) * 100, 14), 86)}%`,
                        top: `${Math.max(activeHoveredPoint.y - 10, 28)}px`
                      }}
                    >
                      <div className="font-semibold text-slate-200">{activeHoveredPoint.fullDate}</div>
                      <div className="flex items-center gap-2 mt-0.5 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-bold text-[#93C5FD]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#3867F0]" />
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
                <div className="flex justify-between text-[10.5px] font-medium text-[#64748B] dark:text-[#77869F] pl-7 pr-2 gap-1 shrink-0 tabular-nums">
                  {trendData.coords.map((pt, idx) => (
                    <span
                      key={idx}
                      className={`truncate transition-colors ${
                        hoveredPointIdx === idx ? 'text-[#3867F0] dark:text-[#93C5FD] font-semibold' : ''
                      }`}
                    >
                      {pt.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              /* Modern Cyber-Analytics Illustrated Empty State (Zero fake data) */
              <div className="relative flex-1 flex flex-col items-center justify-center text-center px-4 py-2 rounded-xl bg-linear-to-br from-[#F7FAFF] via-[#EFF4FF] to-[#F3ECFF] dark:bg-none dark:bg-[#0D172B] border border-[#3867F0]/18 dark:border-[#263650] overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-45 dark:opacity-20 pointer-events-none"
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(56, 103, 240, 0.14) 1px, transparent 1px), radial-gradient(circle at 50% 35%, rgba(56, 103, 240, 0.15), rgba(113, 56, 232, 0.08) 48%, transparent 75%)',
                    backgroundSize: '18px 18px, 100% 100%'
                  }}
                />
                <div className="relative z-10 flex flex-col items-center">
                  {/* Decorative Analytics Shield-Pulse Illustration */}
                  <div className="relative mb-1.5 flex items-center justify-center">
                    <svg
                      aria-hidden="true"
                      className="w-16 h-11"
                      viewBox="0 0 64 44"
                      fill="none"
                    >
                      <defs>
                        <linearGradient id="emptyTrendGlow" x1="0" y1="0" x2="64" y2="44" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#3867F0" />
                          <stop offset="100%" stopColor="#7138E8" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M6 32 C16 32, 20 20, 30 22 C38 24, 44 12, 58 10"
                        stroke="url(#emptyTrendGlow)"
                        strokeOpacity="0.28"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray="3 3"
                      />
                      <circle cx="16" cy="28" r="2.5" fill="#3867F0" fillOpacity="0.35" />
                      <circle cx="48" cy="14" r="2.5" fill="#7138E8" fillOpacity="0.45" />
                      <rect x="20" y="6" width="24" height="24" rx="8" fill="url(#emptyTrendGlow)" />
                    </svg>
                    <TrendingUp className="w-4 h-4 text-white absolute top-2.5" />
                  </div>

                  <p className="text-[13.5px] font-bold text-[#0B1324] dark:text-[#F1F5FC] leading-tight">
                    Your threat insights start here
                  </p>
                  <p className="text-[11.5px] text-[#475569] dark:text-[#94A3B8] mt-0.5 max-w-sm leading-snug">
                    Analyze suspicious links, messages, phones, or QR codes to uncover real-time threat trends.
                  </p>
                  {onNavigateToScan && (
                    <button
                      type="button"
                      onClick={onNavigateToScan}
                      className="mt-2 h-8 px-4 rounded-xl bg-linear-to-r from-[#3867F0] via-[#5452EC] to-[#7138E8] hover:from-[#2B58DF] hover:to-[#622CD4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-[0_6px_16px_-4px_rgba(56,103,240,0.42)] hover:shadow-[0_8px_20px_-4px_rgba(113,56,232,0.48)] hover:-translate-y-px active:translate-y-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7138E8]/50"
                    >
                      <Scan className="w-3.5 h-3.5 shrink-0" />
                      <span>Start a Scan</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Scam Types Distribution (Subtle Lavender Accent) */}
        <section className="bg-linear-to-br from-white via-[#FCF9FF] to-[#F3EDFF]/85 dark:bg-none dark:bg-[#111C32] rounded-2xl border border-[#7138E8]/18 dark:border-[#263650] hover:border-[#7138E8]/35 dark:hover:border-[#7138E8]/50 shadow-[0_4px_20px_-6px_rgba(113,56,232,0.09)] dark:shadow-none transition-all duration-200 flex flex-col h-full min-w-0 min-h-0 overflow-hidden">
          <div className="px-4 py-2 border-b border-[#7138E8]/12 dark:border-[#263650] bg-linear-to-r from-[#FAF8FF] to-[#F2ECFF]/80 dark:bg-none dark:bg-[#17243B]/70 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold text-[#0B1324] dark:text-[#F1F5FC] truncate leading-tight">
                Scam Types Distribution
              </h3>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate leading-tight mt-0.5">
                Breakdown across threat categories
              </p>
            </div>
            <div className="w-7.5 h-7.5 rounded-lg bg-[#7138E8]/12 dark:bg-[#1D1B3A] border border-[#7138E8]/25 dark:border-[#7138E8]/40 text-[#7138E8] dark:text-[#A78BFA] flex items-center justify-center shrink-0">
              <PieChart className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="px-4 py-2.5 flex-1 flex flex-col justify-center min-w-0 min-h-0">
            {isInitialLoading ? (
              <div className="h-full min-h-[125px] rounded-xl bg-slate-50 dark:bg-[#0D172B] animate-pulse" />
            ) : distributionData.total > 0 ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 xl:gap-4 min-w-0">
                {/* Donut Chart */}
                <div className="relative w-28 h-28 xl:w-32 xl:h-32 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full -rotate-90 drop-shadow-xs" viewBox="0 0 100 100" role="img" aria-label="Scam types donut chart">
                    <circle
                      cx="50"
                      cy="50"
                      r={DONUT_RADIUS}
                      stroke="#EDE9FE"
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
                    <div className="w-16 h-16 xl:w-[72px] xl:h-[72px] rounded-full bg-white dark:bg-[#111C32] shadow-inner flex flex-col items-center justify-center text-center px-1">
                      {activeHoveredSlice ? (
                        <>
                          <span className="text-[8.5px] font-bold text-[#7138E8] dark:text-[#A78BFA] uppercase tracking-wider truncate max-w-[60px]">
                            {activeHoveredSlice.key}
                          </span>
                          <span className="text-sm xl:text-base font-extrabold text-[#0B1324] dark:text-[#F1F5FC] leading-tight tabular-nums">
                            {activeHoveredSlice.count}
                          </span>
                          <span className="text-[9.5px] font-semibold text-[#64748B] dark:text-[#A1AEC3] tabular-nums">
                            {activeHoveredSlice.pct}%
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[9px] font-bold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider leading-tight">
                            Threats
                          </span>
                          <span className="text-base xl:text-lg font-extrabold text-[#0B1324] dark:text-[#F1F5FC] leading-tight tabular-nums mt-0.5">
                            {distributionData.total}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Category Legends */}
                <div className="w-full sm:flex-1 min-w-0 max-w-[250px] space-y-1">
                  {distributionData.slices.map((slice) => (
                    <div
                      key={slice.key}
                      onMouseEnter={() => setHoveredSliceKey(slice.key)}
                      onMouseLeave={() => setHoveredSliceKey(null)}
                      className={`px-2.5 py-1 rounded-lg border text-xs transition-all duration-150 cursor-default ${
                        hoveredSliceKey === slice.key
                          ? 'bg-white dark:bg-[#1D2D4A] border-[#7138E8]/45 dark:border-[#7138E8] shadow-2xs'
                          : 'bg-white/75 dark:bg-[#17243B] border-[#7138E8]/12 dark:border-[#263650]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white dark:ring-[#17243B] ${slice.dotClass}`} />
                          <span className="font-semibold text-[#1E293B] dark:text-[#F1F5FC] truncate text-[11px]">
                            {slice.key}
                          </span>
                        </div>
                        <span className="font-bold text-[#0B1324] dark:text-[#F1F5FC] tabular-nums shrink-0 text-[11px]">
                          {slice.count}{' '}
                          <span className="text-[#64748B] dark:text-[#A1AEC3] font-medium">({slice.pct}%)</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Compact Segmented Decorative Empty State (Zero misleading chart values) */
              <div className="relative flex-1 flex flex-col items-center justify-center text-center px-4 py-2 rounded-xl bg-linear-to-br from-[#FCFAFF] via-[#F7F2FF] to-[#EFE8FF]/90 dark:bg-none dark:bg-[#0D172B] border border-[#7138E8]/15 dark:border-[#263650] min-w-0 overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-35 dark:opacity-15 pointer-events-none"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 35%, rgba(113, 56, 232, 0.14), rgba(56, 103, 240, 0.06) 52%, transparent 75%)'
                  }}
                />
                <div className="relative z-10 flex flex-col items-center">
                  <div className="relative mb-1.5 flex items-center justify-center">
                    <svg
                      aria-hidden="true"
                      className="w-12 h-12 -rotate-90"
                      viewBox="0 0 48 48"
                      fill="none"
                    >
                      <circle cx="24" cy="24" r="18" stroke="#3867F0" strokeOpacity="0.45" strokeWidth="4.5" strokeDasharray="24 89" strokeLinecap="round" />
                      <circle cx="24" cy="24" r="18" stroke="#7138E8" strokeOpacity="0.45" strokeWidth="4.5" strokeDasharray="24 89" strokeDashoffset="-28" strokeLinecap="round" />
                      <circle cx="24" cy="24" r="18" stroke="#F2A629" strokeOpacity="0.45" strokeWidth="4.5" strokeDasharray="24 89" strokeDashoffset="-56" strokeLinecap="round" />
                      <circle cx="24" cy="24" r="18" stroke="#E5485D" strokeOpacity="0.45" strokeWidth="4.5" strokeDasharray="24 89" strokeDashoffset="-84" strokeLinecap="round" />
                    </svg>
                    <div className="w-7 h-7 rounded-full bg-white dark:bg-[#17243B] border border-[#7138E8]/20 shadow-xs flex items-center justify-center absolute">
                      <PieChart className="w-3.5 h-3.5 text-[#7138E8] dark:text-[#A78BFA]" />
                    </div>
                  </div>
                  <p className="text-[13px] font-bold text-[#0B1324] dark:text-[#F1F5FC] leading-tight">
                    No threats categorized yet
                  </p>
                  <p className="text-[11.5px] text-[#475569] dark:text-[#94A3B8] mt-0.5 max-w-[240px] leading-snug">
                    Threat categories populate automatically once scans detect risks.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ROW 4: DETECTION SOURCES (40%) & RECENT ACTIVITY (60%) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 xl:gap-3.5 items-stretch min-w-0 min-h-0">
        {/* Left: Detection Sources */}
        <section className="bg-linear-to-br from-white via-[#F9FBFF] to-[#EFF4FF]/75 dark:bg-none dark:bg-[#111C32] rounded-2xl border border-[#3867F0]/18 dark:border-[#263650] hover:border-[#3867F0]/35 dark:hover:border-[#3867F0]/50 shadow-[0_4px_20px_-6px_rgba(56,103,240,0.09)] dark:shadow-none transition-all duration-200 flex flex-col h-full min-w-0 min-h-0 overflow-hidden">
          <div className="px-4 py-2 border-b border-indigo-100/80 dark:border-[#263650] bg-linear-to-r from-[#F8FAFF] to-[#F3F5FF] dark:bg-none dark:bg-[#17243B]/70 flex items-center justify-between gap-3 shrink-0 min-w-0">
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold text-[#0B1324] dark:text-[#F1F5FC] truncate leading-tight">
                Detection Sources
              </h3>
              <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate leading-tight mt-0.5">
                Scan volume across {totalScans} {totalScans === 1 ? 'record' : 'records'}
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-lg bg-[#3867F0]/10 dark:bg-[#111C32] border border-[#3867F0]/20 dark:border-[#263650] text-[10.5px] font-semibold text-[#3867F0] dark:text-[#93C5FD] shrink-0 whitespace-nowrap">
              4 Channels
            </span>
          </div>

          <div className="px-4 py-2 flex-1 flex flex-col justify-center gap-1.5 min-w-0 min-h-0">
            {detectionSources.map((src) => {
              const Icon = src.icon;
              return (
                <div
                  key={src.label}
                  className="space-y-1 px-2 py-1 -mx-2 rounded-xl hover:bg-[#F5F7FF]/90 dark:hover:bg-[#17243B]/75 transition-colors duration-150 group min-w-0"
                >
                  <div className="flex items-center justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-6.5 h-6.5 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${src.iconBg}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] truncate leading-none">
                        {src.label}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#0B1324] dark:text-white tabular-nums shrink-0 leading-none">
                      {src.count}{' '}
                      <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-medium">
                        ({src.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className={`w-full h-2 rounded-full ${src.trackBg} overflow-hidden border border-indigo-100/50 dark:border-[#263650]`}>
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
        <section className="bg-linear-to-br from-white via-[#FCFAFF] to-[#F3EFFF]/70 dark:bg-none dark:bg-[#111C32] rounded-2xl border border-[#7138E8]/16 dark:border-[#263650] hover:border-[#7138E8]/32 dark:hover:border-[#7138E8]/50 shadow-[0_4px_20px_-6px_rgba(113,56,232,0.09)] dark:shadow-none transition-all duration-200 flex flex-col h-full min-w-0 min-h-0 overflow-hidden">
          <div className="px-4 py-2 border-b border-indigo-100/80 dark:border-[#263650] bg-linear-to-r from-[#F8FAFF] to-[#F3F5FF] dark:bg-none dark:bg-[#17243B]/70 flex items-center justify-between gap-3 shrink-0 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#3867F0]/10 dark:bg-[#111C32] border border-[#3867F0]/20 dark:border-[#263650] text-[#3867F0] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Activity className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13.5px] font-bold text-[#0B1324] dark:text-[#F1F5FC] truncate leading-tight">
                  Recent Activity
                </h3>
                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate leading-tight mt-0.5">
                  Latest scan verdicts and risk assessments
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onViewHistory && (
                <button
                  type="button"
                  onClick={onViewHistory}
                  className="text-xs font-semibold text-[#3867F0] dark:text-[#60A5FA] hover:text-[#7138E8] dark:hover:text-[#93C5FD] inline-flex items-center gap-1 cursor-pointer transition-colors group focus-visible:outline-none focus-visible:underline whitespace-nowrap"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button>
              )}
            </div>
          </div>

          <div className="px-4 py-2.5 flex-1 flex flex-col justify-center min-w-0 min-h-0">
            {isInitialLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="h-8 rounded-lg bg-slate-100 dark:bg-[#17243B] animate-pulse" />
                ))}
              </div>
            ) : recentActivity.length > 0 ? (
              <div className="w-full overflow-hidden rounded-xl border border-indigo-100/80 dark:border-[#263650]">
                <table className="w-full table-fixed text-left border-collapse">
                  <thead>
                    <tr className="border-b border-indigo-100/80 dark:border-[#263650] bg-[#F8FAFF] dark:bg-[#17243B]/60 text-[10px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8]">
                      <th className="w-[78px] py-1.5 pl-2.5 pr-1.5 whitespace-nowrap">Type</th>
                      <th className="py-1.5 px-1.5 whitespace-nowrap">Scanned Item</th>
                      <th className="w-[66px] py-1.5 px-1.5 whitespace-nowrap">Risk</th>
                      <th className="w-[88px] py-1.5 px-1.5 whitespace-nowrap">Verdict</th>
                      <th className="w-[96px] hidden sm:table-cell py-1.5 px-1.5 whitespace-nowrap">Date</th>
                      <th className="w-[64px] py-1.5 pl-1.5 pr-2.5 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100/60 dark:divide-[#263650]/70 text-[11.5px]">
                    {recentActivity.map((item) => {
                      const typeInfo = getScanTypeDisplay(item.type);
                      const TypeIcon = typeInfo.icon;
                      const verdictMeta = getNormalizedVerdictMeta(item);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[#F4F7FF] dark:hover:bg-[#17243B]/65 transition-colors"
                        >
                          <td className="py-1.5 pl-2.5 pr-1.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10.5px] font-semibold ${typeInfo.pillClass}`}
                            >
                              <TypeIcon className="w-3 h-3 shrink-0" />
                              <span className="truncate">{typeInfo.label}</span>
                            </span>
                          </td>
                          <td className="py-1.5 px-1.5 min-w-0">
                            <div
                              title={item.content}
                              className="font-medium text-[#0B1324] dark:text-[#F1F5FC] truncate"
                            >
                              {item.content}
                            </div>
                          </td>
                          <td className="py-1.5 px-1.5 whitespace-nowrap tabular-nums">
                            <div className="flex items-center gap-1">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${verdictMeta.dotClass}`} />
                              <span className={`font-bold ${verdictMeta.riskTextClass}`}>
                                {verdictMeta.score}/100
                              </span>
                            </div>
                          </td>
                          <td className="py-1.5 px-1.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold ${verdictMeta.badgeClass}`}
                            >
                              {verdictMeta.label}
                            </span>
                          </td>
                          <td className="py-1.5 px-1.5 hidden sm:table-cell whitespace-nowrap text-[10.5px] text-[#64748B] dark:text-[#A1AEC3] tabular-nums truncate">
                            {formatCompactDate(item)}
                          </td>
                          <td className="py-1.5 pl-1.5 pr-2.5 whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={() => setActiveDetailScan(item)}
                              aria-label={`Inspect scan ${item.content}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#3867F0]/20 dark:border-[#263650] bg-white dark:bg-[#17243B] hover:bg-[#3867F0]/8 dark:hover:bg-[#1D2D4A] hover:border-[#3867F0]/45 text-[10.5px] font-semibold text-[#3867F0] dark:text-[#93C5FD] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3867F0]/30"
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
              /* Compact Illustrated Empty State (No duplicate Start a Scan CTA) */
              <div className="relative flex-1 flex flex-col items-center justify-center text-center px-4 py-2 rounded-xl bg-linear-to-br from-[#F8FAFF] via-[#F5F7FF] to-[#F4EFFF]/80 dark:bg-none dark:bg-[#0D172B] border border-indigo-100/80 dark:border-[#263650] overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-30 dark:opacity-15 pointer-events-none"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 40%, rgba(56, 103, 240, 0.14), rgba(113, 56, 232, 0.06) 50%, transparent 74%)'
                  }}
                />
                <div className="relative z-10 flex flex-col items-center">
                  {/* Refined Activity Radar Emblem */}
                  <div className="relative mb-1.5 flex items-center justify-center">
                    <svg
                      aria-hidden="true"
                      className="w-12 h-12"
                      viewBox="0 0 48 48"
                      fill="none"
                    >
                      <circle cx="24" cy="24" r="20" stroke="#3867F0" strokeOpacity="0.16" strokeWidth="1.5" strokeDasharray="3 3" />
                      <circle cx="24" cy="24" r="14" fill="#7138E8" fillOpacity="0.08" />
                    </svg>
                    <div className="w-9 h-9 rounded-xl bg-linear-to-br from-[#3867F0]/14 via-[#5452EC]/14 to-[#7138E8]/18 dark:from-[#3867F0]/25 dark:to-[#7138E8]/25 border border-[#3867F0]/25 dark:border-[#3867F0]/40 text-[#3867F0] dark:text-[#60A5FA] flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(56,103,240,0.22)] dark:shadow-none absolute">
                      <Activity className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-[13.5px] font-bold text-[#0B1324] dark:text-[#F1F5FC] leading-tight">
                    No recent activity
                  </p>
                  <p className="text-[11.5px] text-[#475569] dark:text-[#94A3B8] mt-0.5 max-w-xs leading-snug">
                    Verdicts, risk scores, and timestamps will appear here once you complete a scan.
                  </p>
                </div>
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

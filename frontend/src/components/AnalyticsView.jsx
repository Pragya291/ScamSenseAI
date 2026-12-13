import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  Sparkles
} from 'lucide-react';
import { getAnalyticsSummary } from '../services/api';

const DATE_RANGE_DAYS = {
  'Last 7 Days': 7,
  'Last 30 Days': 30,
  'Last 90 Days': 90,
  'All Time': null
};

const DONUT_CIRCUMFERENCE = 2 * Math.PI * 38; // ~238.76

function parseScanDate(scan) {
  const raw = scan?.rawDate || scan?.date || scan?.created_at;
  if (!raw) return null;
  const parsed = new Date(typeof raw === 'string' && !raw.includes('T') ? raw.replace(' ', 'T') : raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isThreatScan(scan) {
  const verdict = (scan?.verdict || '').toLowerCase();
  const score = Number(scan?.score ?? 0);
  return verdict === 'high risk' || verdict === 'danger' || verdict === 'scam' || verdict === 'dangerous' || score >= 70;
}

function isSuspiciousScan(scan) {
  if (isThreatScan(scan)) return false;
  const verdict = (scan?.verdict || '').toLowerCase();
  const score = Number(scan?.score ?? 0);
  return verdict === 'suspicious' || (score >= 35 && score < 70);
}

function classifyThreatCategory(scan) {
  const haystack = [
    scan?.content,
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
    return 'Investment';
  }
  if (/\b(apk|malware|trojan|virus|ransomware|spyware|payload|\.exe|accessibility)\b/.test(haystack)) {
    return 'Malware';
  }
  return 'Phishing';
}

function buildSmoothSvgPath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x},${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

export default function AnalyticsView({ scans = [], searchQuery = '', onNavigateToScan }) {
  const [dateRange, setDateRange] = useState('Last 30 Days');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [analyticsSynced, setAnalyticsSynced] = useState(false);
  const [referenceTimeMs, setReferenceTimeMs] = useState(() => Date.now());
  const [hoveredPointIdx, setHoveredPointIdx] = useState(null);
  const [hoveredSliceKey, setHoveredSliceKey] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await getAnalyticsSummary();
      if (res && res.data) {
        setAnalyticsSynced(true);
      }
    } catch {
      setAnalyticsSynced(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    getAnalyticsSummary()
      .then((res) => {
        if (isMounted && res && res.data) setAnalyticsSynced(true);
      })
      .catch(() => {
        if (isMounted) setAnalyticsSynced(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Filter scans by selected date range and global search query
  const filteredScans = useMemo(() => {
    const daysLimit = DATE_RANGE_DAYS[dateRange];
    const cutoff = daysLimit ? new Date(referenceTimeMs - daysLimit * 24 * 60 * 60 * 1000) : null;
    const query = (searchQuery || '').trim().toLowerCase();

    return (scans || []).filter((scan) => {
      if (cutoff) {
        const dt = parseScanDate(scan);
        if (dt && dt < cutoff) return false;
      }
      if (query) {
        const matchContent = (scan.content || '').toLowerCase().includes(query);
        const matchType = (scan.type || '').toLowerCase().includes(query);
        const matchVerdict = (scan.verdict || '').toLowerCase().includes(query);
        if (!matchContent && !matchType && !matchVerdict) return false;
      }
      return true;
    });
  }, [scans, dateRange, searchQuery, referenceTimeMs]);

  // Real KPI Metrics
  const totalScans = filteredScans.length;
  const threatsDetected = useMemo(() => filteredScans.filter(isThreatScan).length, [filteredScans]);
  const suspiciousCount = useMemo(() => filteredScans.filter(isSuspiciousScan).length, [filteredScans]);
  const safeCount = useMemo(
    () => Math.max(0, totalScans - threatsDetected - suspiciousCount),
    [totalScans, threatsDetected, suspiciousCount]
  );

  const threatRate = totalScans > 0 ? Math.round((threatsDetected / totalScans) * 100) : 0;
  const suspiciousRate = totalScans > 0 ? Math.round((suspiciousCount / totalScans) * 100) : 0;
  const safeRate = totalScans > 0 ? Math.round((safeCount / totalScans) * 100) : 0;

  // Real Scam Trends time-series buckets
  const trendData = useMemo(() => {
    if (filteredScans.length === 0) {
      return { buckets: [], maxVal: 4, linePath: '', areaPath: '', coords: [] };
    }

    const bucketCount = 7;
    const daysSpan = DATE_RANGE_DAYS[dateRange] || 30;
    const endMs = referenceTimeMs;
    const startMs = endMs - (daysSpan - 1) * 24 * 60 * 60 * 1000;
    const stepMs = (endMs - startMs) / (bucketCount - 1);

    const buckets = Array.from({ length: bucketCount }, (_, idx) => {
      const bucketDate = new Date(startMs + idx * stepMs);
      return {
        label: bucketDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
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

    const chartLeft = 36;
    const chartRight = 496;
    const chartTop = 18;
    const chartBottom = 142;
    const usableW = chartRight - chartLeft;
    const usableH = chartBottom - chartTop;

    const coords = buckets.map((b, idx) => ({
      ...b,
      x: chartLeft + (idx / (buckets.length - 1)) * usableW,
      y: chartBottom - (b.threats / maxVal) * usableH
    }));

    const linePath = buildSmoothSvgPath(coords);
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)},${chartBottom} L ${coords[0].x.toFixed(1)},${chartBottom} Z`
        : '';

    return { buckets, maxVal, linePath, areaPath, coords };
  }, [filteredScans, dateRange, referenceTimeMs]);

  // Real Scam Types Distribution (Phishing, OTP Fraud, Investment, Malware)
  const distributionData = useMemo(() => {
    const categories = [
      { key: 'Phishing', color: '#3982F6', dotClass: 'bg-[#2563EB] dark:bg-[#3982F6]', count: 0 },
      { key: 'OTP Fraud', color: '#6554F5', dotClass: 'bg-[#7C3AED] dark:bg-[#6554F5]', count: 0 },
      { key: 'Investment', color: '#F59E0B', dotClass: 'bg-[#F59E0B]', count: 0 },
      { key: 'Malware', color: '#EF4444', dotClass: 'bg-[#EF4444]', count: 0 }
    ];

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
    const counts = { message: 0, url: 0, qr: 0, phone: 0 };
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
        label: 'Message (SMS / Email)',
        count: counts.message,
        pct: pct(counts.message),
        barClass: 'bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#6554F5] dark:to-[#3982F6]',
        iconBg: 'bg-indigo-50 text-[#4F46E5] border-indigo-100 dark:bg-[#17243B] dark:text-[#6554F5] dark:border-[#263650]',
        trackBg: 'bg-indigo-50/90 dark:bg-[#101B30]',
        icon: MessageSquare
      },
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
        label: 'QR Code',
        count: counts.qr,
        pct: pct(counts.qr),
        barClass: 'bg-linear-to-r from-[#7C3AED] to-[#9333EA] dark:from-[#6554F5] dark:to-[#8B5CF6]',
        iconBg: 'bg-purple-50 text-[#7C3AED] border-purple-100 dark:bg-[#17243B] dark:text-[#A78BFA] dark:border-[#263650]',
        trackBg: 'bg-purple-50/90 dark:bg-[#101B30]',
        icon: QrCode
      },
      {
        label: 'Phone & Screenshot',
        count: counts.phone,
        pct: pct(counts.phone),
        barClass: 'bg-linear-to-r from-pink-500 to-rose-500 dark:from-[#EC4899] dark:to-[#F43F5E]',
        iconBg: 'bg-pink-50 text-pink-600 border-pink-100 dark:bg-[#17243B] dark:text-[#F472B6] dark:border-[#263650]',
        trackBg: 'bg-pink-50/90 dark:bg-[#101B30]',
        icon: Phone
      }
    ];
  }, [filteredScans]);

  const recentActivity = useMemo(() => filteredScans.slice(0, 3), [filteredScans]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setReferenceTimeMs(Date.now());
    await fetchAnalytics();
    setTimeout(() => setIsRefreshing(false), 450);
  };

  const handleExportAnalytics = () => {
    const rows = [
      ['Metric', 'Count', 'Share / Notes'],
      ['Date Range', dateRange, ''],
      ['Total Scans', String(totalScans), '100%'],
      ['Threats Detected', String(threatsDetected), `${threatRate}%`],
      ['Suspicious', String(suspiciousCount), `${suspiciousRate}%`],
      ['Safe', String(safeCount), `${safeRate}%`],
      ['', '', ''],
      ['Category', 'Threat Count', 'Share'],
      ...distributionData.slices.map((s) => [s.key, String(s.count), `${s.pct}%`])
    ];

    const csvBody = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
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
      label: 'Total Scans',
      value: totalScans.toLocaleString(),
      pill: totalScans > 0 ? dateRange : 'Ready to scan',
      icon: BarChart3,
      topBar: 'from-[#2563EB] to-[#4F46E5] dark:from-[#3982F6] dark:to-[#6554F5]',
      cardTint: 'bg-linear-to-br from-white via-white to-blue-50/55 dark:bg-none dark:bg-[#111C32]',
      iconBox: 'bg-linear-to-br from-[#2563EB] to-[#4F46E5] text-white shadow-md shadow-blue-500/25 dark:bg-none dark:bg-[#17243B] dark:text-[#3982F6] dark:border dark:border-[#263650] dark:shadow-none',
      pillClass: 'bg-[#EEF2FF] text-[#2563EB] border-blue-200/80 dark:bg-[#17243B] dark:text-[#A1AEC3] dark:border-[#263650]',
      hoverBorder: 'hover:border-blue-300/90 dark:hover:border-[#3982F6]/60'
    },
    {
      label: 'Threats Detected',
      value: threatsDetected.toLocaleString(),
      pill: `${threatRate}% of scans`,
      icon: ShieldAlert,
      topBar: 'from-red-500 to-rose-600 dark:from-[#EF4444] dark:to-[#DC2626]',
      cardTint: 'bg-linear-to-br from-white via-white to-red-50/50 dark:bg-none dark:bg-[#111C32]',
      iconBox: 'bg-linear-to-br from-red-500 to-rose-600 text-white shadow-md shadow-red-500/25 dark:bg-none dark:bg-[#17243B] dark:text-[#F87171] dark:border dark:border-[#263650] dark:shadow-none',
      pillClass: 'bg-red-50 text-red-700 border-red-200/80 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60',
      hoverBorder: 'hover:border-red-300/80 dark:hover:border-[#F87171]/50'
    },
    {
      label: 'Suspicious',
      value: suspiciousCount.toLocaleString(),
      pill: `${suspiciousRate}% of scans`,
      icon: AlertTriangle,
      topBar: 'from-amber-400 to-orange-500 dark:from-[#F97316] dark:to-[#F59E0B]',
      cardTint: 'bg-linear-to-br from-white via-white to-amber-50/55 dark:bg-none dark:bg-[#111C32]',
      iconBox: 'bg-linear-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25 dark:bg-none dark:bg-[#17243B] dark:text-[#FB923C] dark:border dark:border-[#263650] dark:shadow-none',
      pillClass: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-[#271E14] dark:text-[#FB923C] dark:border-[#78350F]/60',
      hoverBorder: 'hover:border-amber-300/80 dark:hover:border-[#FB923C]/50'
    },
    {
      label: 'Safe',
      value: safeCount.toLocaleString(),
      pill: `${safeRate}% of scans`,
      icon: ShieldCheck,
      topBar: 'from-emerald-500 to-teal-600 dark:from-[#10B981] dark:to-[#059669]',
      cardTint: 'bg-linear-to-br from-white via-white to-emerald-50/55 dark:bg-none dark:bg-[#111C32]',
      iconBox: 'bg-linear-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25 dark:bg-none dark:bg-[#17243B] dark:text-[#34D399] dark:border dark:border-[#263650] dark:shadow-none',
      pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#065F46]/60',
      hoverBorder: 'hover:border-emerald-300/80 dark:hover:border-[#34D399]/50'
    }
  ];

  const activeHoveredPoint = hoveredPointIdx !== null ? trendData.coords[hoveredPointIdx] : null;
  const activeHoveredSlice = hoveredSliceKey
    ? distributionData.slices.find((s) => s.key === hoveredSliceKey)
    : null;

  return (
    <div className="analytics-grid-shell animate-in fade-in duration-300">
      
      {/* ROW 1: HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-linear-to-tr from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shadow-md shadow-indigo-500/25 dark:shadow-none shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl xl:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-tight">
                Analytics
              </h1>
              {analyticsSynced && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-[#0F2622] border border-emerald-200/80 dark:border-[#065F46]/60 text-[10px] font-semibold text-emerald-700 dark:text-[#34D399] shadow-2xs dark:shadow-none">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-[#34D399]" />
                  Live Sync
                </span>
              )}
            </div>
            <p className="text-xs text-[#475569] dark:text-[#A1AEC3] mt-0.5 leading-snug truncate">
              Insights into your scans, threats detected and safety trends.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Date-Range Selector */}
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#3982F6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              aria-label="Select date range"
              className="h-9 xl:h-10 pl-8.5 pr-3.5 rounded-xl border border-indigo-100/90 dark:border-[#263650] bg-white/95 dark:bg-[#17243B] text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] hover:border-indigo-300 dark:hover:border-[#3982F6]/60 focus:outline-hidden focus:ring-4 focus:ring-[#4F46E5]/10 focus:border-[#4F46E5] dark:focus:ring-[#6554F5]/25 dark:focus:border-[#6554F5] cursor-pointer shadow-2xs dark:shadow-none transition"
            >
              <option value="Last 7 Days">Last 7 Days</option>
              <option value="Last 30 Days">Last 30 Days</option>
              <option value="Last 90 Days">Last 90 Days</option>
              <option value="All Time">All Time</option>
            </select>
          </div>

          {/* Refresh Button */}
          <button
            onClick={handleRefresh}
            aria-label="Refresh analytics"
            title="Refresh Metrics"
            className="w-9 h-9 xl:w-10 xl:h-10 rounded-xl border border-indigo-100/90 dark:border-[#263650] bg-white/95 dark:bg-[#17243B] hover:bg-[#F8FAFF] dark:hover:bg-[#1D2D4A] hover:border-indigo-300 dark:hover:border-[#3982F6]/60 text-slate-600 dark:text-[#A1AEC3] hover:text-[#4F46E5] dark:hover:text-[#F1F5FC] flex items-center justify-center transition-all duration-200 shadow-2xs dark:shadow-none cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 transition-transform ${isRefreshing ? 'animate-spin text-[#4F46E5] dark:text-[#3982F6]' : ''}`} />
          </button>

          {/* Export Report Button */}
          <button
            onClick={handleExportAnalytics}
            className="h-9 xl:h-10 px-3.5 xl:px-4 rounded-xl bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#6554F5] dark:via-[#6554F5] dark:to-[#7C3AED] hover:from-[#1D4ED8] hover:to-[#6D28D9] dark:hover:from-[#5746E8] dark:hover:to-[#6D28D9] text-white text-xs font-semibold flex items-center gap-2 transition-all duration-200 shadow-[0_6px_18px_-4px_rgba(79,70,229,0.4)] dark:shadow-none hover:shadow-[0_10px_24px_-4px_rgba(79,70,229,0.5)] dark:hover:shadow-none hover:-translate-y-0.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* ROW 2: FOUR EQUALLY SIZED STATISTICS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 xl:gap-4 items-stretch min-w-0">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`overflow-hidden ${card.cardTint} backdrop-blur-md dark:backdrop-blur-none rounded-2xl border border-indigo-100/80 dark:border-[#263650] ${card.hoverBorder} shadow-[0_6px_24px_-8px_rgba(37,99,235,0.09)] dark:shadow-none hover:shadow-[0_14px_30px_-8px_rgba(79,70,229,0.16)] dark:hover:shadow-none hover:-translate-y-0.5 transition-all duration-200 flex flex-col h-full min-w-0 group`}
            >
              {/* Flow Top Accent Strip */}
              <div className={`h-[3px] w-full shrink-0 bg-linear-to-r ${card.topBar}`} />

              <div className="p-4 xl:p-4.5 flex-1 flex flex-col justify-between gap-3 min-w-0">
                <div className="flex items-start justify-between gap-2.5 min-w-0">
                  <div className="min-w-0">
                    <span className="text-[10.5px] xl:text-[11px] font-bold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider block truncate">
                      {card.label}
                    </span>
                    <div className="text-2xl xl:text-[28px] 2xl:text-[32px] font-extrabold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-none mt-2 tabular-nums">
                      {card.value}
                    </div>
                  </div>
                  <div className={`w-10 h-10 xl:w-11 xl:h-11 rounded-xl xl:rounded-2xl ${card.iconBox} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105`}>
                    <Icon className="w-4.5 h-4.5 xl:w-5 xl:h-5" />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold ${card.pillClass}`}>
                    {card.pill}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ROW 3: ANALYTICS CHARTS (60% / 40% EQUAL HEIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3.5 xl:gap-4 items-stretch min-w-0 min-h-0">
        
        {/* Left: Scam Trends (~60% width) */}
        <section className="bg-white/95 dark:bg-[#111C32] backdrop-blur-md dark:backdrop-blur-none rounded-2xl border border-indigo-100/90 dark:border-[#263650] shadow-[0_8px_28px_-8px_rgba(79,70,229,0.1)] dark:shadow-none flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
          
          {/* Header Strip */}
          <div className="px-4 py-2.5 xl:px-5 xl:py-3 bg-linear-to-r from-[#F8FAFF] via-[#F4F6FF] to-[#F5F3FF]/80 dark:bg-none dark:bg-[#17243B] border-b border-indigo-100/70 dark:border-[#263650] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Scam Trends ({dateRange})
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Threats and suspicious items detected over time
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeHoveredPoint ? (
                <div className="px-2.5 py-1 rounded-full bg-white dark:bg-[#111C32] border border-indigo-200 dark:border-[#263650] text-[11px] font-semibold text-[#0F172A] dark:text-[#F1F5FC] shadow-2xs dark:shadow-none">
                  {activeHoveredPoint.label}:{' '}
                  <span className="text-[#7C3AED] dark:text-[#3982F6]">
                    {activeHoveredPoint.threats} threat{activeHoveredPoint.threats === 1 ? '' : 's'}
                  </span>{' '}
                  ({activeHoveredPoint.total} scan{activeHoveredPoint.total === 1 ? '' : 's'})
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 dark:bg-[#111C32] border border-purple-200/70 dark:border-[#263650] text-[11px] font-semibold text-[#5B21B6] dark:text-[#F1F5FC] shadow-2xs dark:shadow-none">
                  <span className="w-2 h-2 rounded-full bg-linear-to-r from-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5]" />
                  <span>Detected Threats</span>
                </div>
              )}
            </div>
          </div>

          <div className="p-3.5 xl:p-4 flex-1 min-h-0 flex flex-col justify-between min-w-0">
            {filteredScans.length > 0 ? (
              <div className="w-full flex-1 min-h-0 flex flex-col justify-between gap-2 min-w-0 animate-chart-reveal rounded-xl dark:bg-[#0D172B] dark:border dark:border-[#263650] dark:p-3">
                <div className="w-full flex-1 min-h-[115px] min-w-0 overflow-hidden">
                  <svg className="w-full h-full overflow-hidden" viewBox="0 0 520 160" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="scamTrendAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6554F5" stopOpacity="0.28" />
                        <stop offset="55%" stopColor="#3982F6" stopOpacity="0.12" />
                        <stop offset="100%" stopColor="#6554F5" stopOpacity="0.01" />
                      </linearGradient>
                      <linearGradient id="scamTrendStrokeGradient" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#3982F6" />
                        <stop offset="50%" stopColor="#6554F5" />
                        <stop offset="100%" stopColor="#8B5CF6" />
                      </linearGradient>
                    </defs>

                    {/* Dashed Horizontal Grid Lines & Dynamic Y-Axis Labels */}
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                      const yPos = 18 + ratio * 124;
                      const tickVal = Math.round(trendData.maxVal * (1 - ratio));
                      return (
                        <g key={idx}>
                          <line
                            x1="34"
                            y1={yPos}
                            x2="504"
                            y2={yPos}
                            stroke="#E0E7FF"
                            strokeDasharray={idx === 4 ? undefined : '4 4'}
                            className="dark:stroke-[#263650]"
                            strokeWidth="1"
                          />
                          <text x="6" y={yPos + 3.5} fontSize="10" fontWeight="600" className="font-sans fill-[#64748B] dark:fill-[#A1AEC3]">
                            {tickVal}
                          </text>
                        </g>
                      );
                    })}

                    {/* Hover Crosshair Guide */}
                    {activeHoveredPoint && (
                      <line
                        x1={activeHoveredPoint.x}
                        y1="18"
                        x2={activeHoveredPoint.x}
                        y2="142"
                        stroke="#6554F5"
                        strokeOpacity="0.55"
                        strokeDasharray="3 3"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Area Gradient Beneath Line */}
                    {trendData.areaPath && (
                      <path d={trendData.areaPath} fill="url(#scamTrendAreaGradient)" />
                    )}

                    {/* Smooth Vibrant Gradient Line */}
                    {trendData.linePath && (
                      <path
                        d={trendData.linePath}
                        fill="none"
                        stroke="url(#scamTrendStrokeGradient)"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    )}

                    {/* Interactive Data Points */}
                    {trendData.coords.map((pt, idx) => {
                      const isHovered = hoveredPointIdx === idx;
                      return (
                        <g
                          key={idx}
                          onMouseEnter={() => setHoveredPointIdx(idx)}
                          onMouseLeave={() => setHoveredPointIdx(null)}
                          className="cursor-pointer"
                        >
                          <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                          {isHovered && (
                            <circle cx={pt.x} cy={pt.y} r="9" fill="#6554F5" fillOpacity="0.22" />
                          )}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 5.5 : 4}
                            fill="#6554F5"
                            className="stroke-white dark:stroke-[#111C32]"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* X-Axis Dates */}
                <div className="flex justify-between text-[11px] font-semibold text-[#64748B] dark:text-[#A1AEC3] pl-7 pr-2 gap-1 shrink-0">
                  {trendData.coords.map((pt, idx) => (
                    <span key={idx} className="truncate">
                      {pt.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              /* Contained Cybersecurity Trend Empty State */
              <div className="relative overflow-hidden flex-1 min-h-0 flex flex-col items-center justify-center text-center py-4 px-4 rounded-xl bg-linear-to-br from-[#F8FAFF] via-[#EEF2FF]/85 to-[#F5F3FF] dark:bg-none dark:bg-[#0D172B] border border-indigo-100/90 dark:border-[#263650]">
                {/* Subtle Background Chart Illustration */}
                <svg
                  viewBox="0 0 420 130"
                  aria-hidden="true"
                  className="w-full max-w-[380px] h-24 mb-2 text-[#6554F5] dark:text-[#3982F6] opacity-70 dark:opacity-80 pointer-events-none"
                >
                  <defs>
                    <linearGradient id="emptyTrendArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6554F5" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#6554F5" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[24, 54, 84, 114].map((y) => (
                    <line
                      key={y}
                      x1="12"
                      y1={y}
                      x2="408"
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.15"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  ))}
                  <path
                    d="M 16 102 C 72 96, 104 66, 154 74 C 204 82, 236 42, 286 50 C 336 58, 366 28, 404 34 L 404 114 L 16 114 Z"
                    fill="url(#emptyTrendArea)"
                  />
                  <path
                    d="M 16 102 C 72 96, 104 66, 154 74 C 204 82, 236 42, 286 50 C 336 58, 366 28, 404 34"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.45"
                    strokeWidth="2.2"
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                  />
                  {[
                    [16, 102],
                    [154, 74],
                    [286, 50],
                    [404, 34]
                  ].map(([cx, cy], idx) => (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r="3.5"
                      className="fill-[#6554F5] dark:fill-[#3982F6] stroke-white dark:stroke-[#0D172B]"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>

                <div className="relative flex items-center justify-center mb-2">
                  <span className="absolute w-12 h-12 rounded-2xl bg-[#4F46E5]/20 animate-radar-soft dark:hidden" />
                  <div className="relative w-10 h-10 rounded-xl bg-linear-to-tr from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shadow-md shadow-indigo-500/25 dark:shadow-none">
                    <Scan className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC]">
                  Ready to Visualize Scam Trends
                </p>
                <p className="text-[11px] sm:text-xs text-[#475569] dark:text-[#A1AEC3] mt-0.5 max-w-sm leading-snug">
                  Analyze a suspicious URL, SMS, phone number, or QR code to populate daily threat intelligence curves.
                </p>
                {onNavigateToScan && (
                  <button
                    onClick={onNavigateToScan}
                    className="mt-3 px-4 py-2 xl:px-5 rounded-xl bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#6554F5] dark:to-[#3982F6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-[0_6px_18px_-4px_rgba(79,70,229,0.4)] dark:shadow-none hover:shadow-[0_10px_24px_-4px_rgba(79,70,229,0.5)] dark:hover:opacity-95 hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Start a Scan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right: Scam Types Distribution (~40% width) */}
        <section className="bg-white/95 dark:bg-[#111C32] backdrop-blur-md dark:backdrop-blur-none rounded-2xl border border-indigo-100/90 dark:border-[#263650] shadow-[0_8px_28px_-8px_rgba(79,70,229,0.1)] dark:shadow-none flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
          
          {/* Header Strip */}
          <div className="px-4 py-2.5 xl:px-5 xl:py-3 bg-linear-to-r from-[#F8FAFF] via-[#F4F6FF] to-[#F5F3FF]/80 dark:bg-none dark:bg-[#17243B] border-b border-indigo-100/70 dark:border-[#263650] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Scam Types Distribution
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Breakdown by threat category
              </p>
            </div>
            <div className="w-8 h-8 rounded-xl bg-white/90 dark:bg-[#111C32] border border-purple-200/70 dark:border-[#263650] text-[#7C3AED] dark:text-[#6554F5] flex items-center justify-center shrink-0 shadow-2xs dark:shadow-none">
              <PieChart className="w-4 h-4" />
            </div>
          </div>

          <div className="p-3.5 xl:p-4 flex-1 min-h-0 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-center gap-3.5 xl:gap-5 min-w-0">
            {/* Donut Chart */}
            <div className="relative w-32 h-32 xl:w-36 xl:h-36 2xl:w-44 2xl:h-44 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90 overflow-hidden" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  stroke="#E0E7FF"
                  strokeDasharray={distributionData.total === 0 ? '4 3' : undefined}
                  className="dark:stroke-[#263650]"
                  strokeWidth="14"
                  fill="none"
                />

                {distributionData.total > 0 &&
                  distributionData.slices.map((slice) =>
                    slice.count > 0 ? (
                      <circle
                        key={slice.key}
                        cx="50"
                        cy="50"
                        r="38"
                        stroke={slice.color}
                        strokeWidth={hoveredSliceKey === slice.key ? 17 : 14}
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

              {/* Centered Value Inside Donut */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-[68px] h-[68px] xl:w-20 xl:h-20 2xl:w-24 2xl:h-24 rounded-full bg-linear-to-br from-white to-[#F4F6FF] dark:bg-none dark:bg-[#17243B] border border-indigo-100/80 dark:border-[#263650] shadow-2xs dark:shadow-none flex flex-col items-center justify-center text-center px-1">
                  {activeHoveredSlice ? (
                    <>
                      <span className="text-[9px] font-bold text-[#4F46E5] dark:text-[#3982F6] uppercase tracking-wider truncate max-w-[62px]">
                        {activeHoveredSlice.key}
                      </span>
                      <span className="text-base xl:text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5FC] leading-tight">
                        {activeHoveredSlice.pct}%
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[9px] font-bold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider">
                        Threats
                      </span>
                      <span className="text-lg xl:text-xl font-extrabold text-[#0F172A] dark:text-[#F1F5FC] leading-tight tabular-nums">
                        {distributionData.total}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Aligned Legend Cards */}
            <div className="w-full sm:flex-1 lg:w-full xl:flex-1 min-w-0 max-w-[260px] space-y-2">
              {distributionData.slices.map((slice) => (
                <div
                  key={slice.key}
                  onMouseEnter={() => setHoveredSliceKey(slice.key)}
                  onMouseLeave={() => setHoveredSliceKey(null)}
                  className={`px-3 py-2 rounded-xl border text-xs transition-colors duration-150 cursor-default space-y-1.5 ${
                    hoveredSliceKey === slice.key
                      ? 'bg-[#EEF2FF] dark:bg-[#1D2D4A] border-indigo-300 dark:border-[#6554F5]'
                      : 'bg-[#F8FAFF] dark:bg-[#17243B] border-indigo-100/70 dark:border-[#263650]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${slice.dotClass}`} />
                      <span className="font-semibold text-[#1E293B] dark:text-[#F1F5FC] truncate">
                        {slice.key}
                      </span>
                    </div>
                    <span className="font-bold text-[#0F172A] dark:text-[#F1F5FC] tabular-nums shrink-0">
                      {slice.pct}%
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-indigo-100/70 dark:bg-[#101B30] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${slice.pct}%`,
                        backgroundColor: slice.color
                      }}
                    />
                  </div>
                </div>
              ))}
              {distributionData.total === 0 && (
                <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] text-center xl:text-left px-1 pt-0.5">
                  No threat detections in {dateRange.toLowerCase()} yet.
                </p>
              )}
            </div>
          </div>
        </section>

      </div>

      {/* ROW 4: BOTTOM ANALYTICS (50% / 50% EQUAL HEIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 xl:gap-4 items-stretch min-w-0 min-h-0">
        
        {/* Left: Detection Sources (50% width) */}
        <section className="bg-white/95 dark:bg-[#111C32] backdrop-blur-md dark:backdrop-blur-none rounded-2xl p-3.5 xl:p-4.5 border border-indigo-100/90 dark:border-[#263650] shadow-[0_6px_24px_-8px_rgba(37,99,235,0.08)] dark:shadow-none flex flex-col justify-between gap-3 h-full min-h-0 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Detection Sources
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Channel breakdown across {totalScans} {totalScans === 1 ? 'scan' : 'scans'}
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-lg bg-[#F4F6FF] dark:bg-[#17243B] border border-indigo-100 dark:border-[#263650] text-[11px] font-semibold text-[#4F46E5] dark:text-[#A1AEC3] shrink-0">
              4 Channels
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 my-auto min-w-0">
            {detectionSources.map((src) => {
              const Icon = src.icon;
              return (
                <div key={src.label} className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between text-xs gap-2 min-w-0">
                    <span className="flex items-center gap-2 font-semibold text-[#1E293B] dark:text-[#F1F5FC] min-w-0">
                      <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${src.iconBg}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="truncate text-[11.5px] xl:text-xs">{src.label}</span>
                    </span>
                    <span className="font-bold text-[#0F172A] dark:text-[#F1F5FC] tabular-nums shrink-0 text-[11.5px]">
                      {src.count > 0 ? `${src.count} • ${src.pct}%` : '0%'}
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

        {/* Right: Recent Activity (50% width) */}
        <section className="bg-white/95 dark:bg-[#111C32] backdrop-blur-md dark:backdrop-blur-none rounded-2xl p-3.5 xl:p-4.5 border border-indigo-100/90 dark:border-[#263650] shadow-[0_6px_24px_-8px_rgba(37,99,235,0.08)] dark:shadow-none flex flex-col justify-between gap-3 h-full min-h-0 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                Recent Activity
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                Latest scan verdicts and risk scores
              </p>
            </div>
            {onNavigateToScan && (
              <button
                onClick={onNavigateToScan}
                className="text-xs font-semibold text-[#4F46E5] dark:text-[#3982F6] hover:text-[#2563EB] dark:hover:text-[#6554F5] inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
              >
                <span>New Scan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-center overflow-y-auto dashboard-scroll min-w-0">
            {recentActivity.length > 0 ? (
              <div className="space-y-2 min-w-0">
                {recentActivity.map((item) => {
                  const threat = isThreatScan(item);
                  const suspicious = isSuspiciousScan(item);
                  const Icon = threat ? ShieldAlert : suspicious ? AlertTriangle : ShieldCheck;
                  const iconBox = threat
                    ? 'bg-linear-to-br from-red-500 to-rose-600 text-white shadow-xs shadow-red-500/20 dark:bg-none dark:bg-[#111C32] dark:text-[#F87171] dark:border dark:border-[#263650] dark:shadow-none'
                    : suspicious
                    ? 'bg-linear-to-br from-amber-400 to-orange-500 text-white shadow-xs shadow-amber-500/20 dark:bg-none dark:bg-[#111C32] dark:text-[#FB923C] dark:border dark:border-[#263650] dark:shadow-none'
                    : 'bg-linear-to-br from-emerald-500 to-teal-600 text-white shadow-xs shadow-emerald-500/20 dark:bg-none dark:bg-[#111C32] dark:text-[#34D399] dark:border dark:border-[#263650] dark:shadow-none';
                  const riskPill = threat
                    ? 'bg-red-50 text-red-700 border-red-200 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60'
                    : suspicious
                    ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-[#271E14] dark:text-[#FB923C] dark:border-[#78350F]/60'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#065F46]/60';

                  return (
                    <div
                      key={item.id}
                      className="px-3 py-2 rounded-xl border border-indigo-100/80 dark:border-[#263650] bg-linear-to-r from-[#F8FAFF] to-white dark:bg-none dark:bg-[#17243B] hover:border-indigo-200 dark:hover:border-[#3982F6]/60 hover:shadow-xs dark:hover:shadow-none transition-all duration-150 flex items-center justify-between gap-3 min-w-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconBox}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                            {item.content}
                          </div>
                          <div className="text-[10.5px] text-[#64748B] dark:text-[#A1AEC3] truncate">
                            <span className="font-medium text-[#4F46E5] dark:text-[#3982F6]">{item.type}</span>
                            {' • '}
                            {item.date || item.timestamp || 'Recently'}
                          </div>
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-bold shrink-0 tabular-nums ${riskPill}`}>
                        Risk: {Math.round(item.score ?? 0)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-3.5 px-4 rounded-xl bg-linear-to-br from-[#F8FAFF] via-[#F4F6FF] to-[#F5F3FF]/80 dark:bg-none dark:bg-[#17243B] border border-indigo-100/80 dark:border-[#263650] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-linear-to-br from-[#2563EB]/15 to-[#7C3AED]/15 dark:bg-none dark:bg-[#111C32] border border-indigo-200/70 dark:border-[#263650] text-[#4F46E5] dark:text-[#6554F5] flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5FC]">
                      No recent scan activity
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] mt-0.5 leading-snug">
                      Verdicts, risk scores, and timestamps will appear here after your first scan.
                    </p>
                  </div>
                </div>
                {onNavigateToScan && (
                  <button
                    onClick={onNavigateToScan}
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#6554F5] border border-indigo-200 dark:border-[#6554F5] text-[#4F46E5] dark:text-white text-xs font-semibold hover:bg-indigo-50 dark:hover:bg-[#5746E8] transition shrink-0 cursor-pointer shadow-2xs dark:shadow-none"
                  >
                    Run Scan
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

      </div>

    </div>
  );
}

export { AnalyticsView as AnalyticsDashboard };

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  History,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Search,
  Download,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  FileText,
  X,
  Calendar,
  Globe,
  MessageSquare,
  Mail,
  Phone,
  QrCode,
  Layers,
  TrendingUp,
  Scan,
  ArrowRight
} from 'lucide-react';
import { getScanHistory, deleteScanHistory } from '../services/api';

const PAGE_SIZE = 6;

const DATE_RANGE_OPTIONS = [
  { value: 'Last 7 days', label: 'Last 7 days', days: 7 },
  { value: 'Last 30 days', label: 'Last 30 days', days: 30 },
  { value: 'Last 90 days', label: 'Last 90 days', days: 90 },
  { value: 'All time', label: 'All time', days: null }
];

function parseDateSafe(raw) {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const normalized =
    typeof raw === 'string' && !raw.includes('T') && /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)
      ? raw.replace(' ', 'T')
      : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeVerdict(rawVerdict, score) {
  const v = String(rawVerdict || '').trim().toLowerCase();
  if (v === 'danger' || v === 'high risk' || v === 'scam' || v === 'dangerous' || score >= 70) {
    return 'Danger';
  }
  if (v === 'suspicious' || (score >= 35 && score < 70)) {
    return 'Suspicious';
  }
  return 'Safe';
}

function normalizeScanRecord(item) {
  const score = Math.max(0, Math.min(100, Math.round(Number(item?.score ?? item?.risk_score ?? 0) || 0)));
  const verdict = normalizeVerdict(item?.verdict || item?.risk_level, score);
  const rawType = String(item?.type || item?.scan_type || 'URL').toUpperCase();
  const parsedDate = parseDateSafe(item?.rawDate || item?.created_at || item?.date);

  const formattedDate = parsedDate
    ? parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : (item?.date || 'Recently');
  const formattedTime = parsedDate
    ? parsedDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : (item?.timestamp || '');

  const category = item?.scam_category || item?.primary_category || '';
  const subType =
    item?.subType ||
    (category ? `${rawType} • ${category}` : `${rawType} • Security Scan`);

  const indicators = Array.isArray(item?.indicators) && item.indicators.length > 0
    ? item.indicators
    : [item?.summary || 'Security analysis complete.'];

  return {
    id: String(item?.id ?? ''),
    content: item?.input_content || item?.content || 'Scanned Content',
    type: rawType,
    subType,
    category,
    parsedDate,
    formattedDate,
    formattedTime,
    date: parsedDate ? `${formattedDate}${formattedTime ? `, ${formattedTime}` : ''}` : (item?.date || 'Just now'),
    score,
    verdict,
    indicators,
    recommendation:
      item?.recommendation ||
      (verdict === 'Danger'
        ? 'Avoid interacting with this content and block or report the sender.'
        : verdict === 'Suspicious'
        ? 'Verify through official channels before clicking links or sharing information.'
        : 'No malicious signals detected, though standard security caution always applies.')
  };
}

function getTypeIcon(type) {
  const t = String(type || '').toUpperCase();
  if (t.includes('SMS') || t.includes('MESSAGE') || t.includes('TEXT')) return MessageSquare;
  if (t.includes('EMAIL') || t.includes('MAIL')) return Mail;
  if (t.includes('PHONE')) return Phone;
  if (t.includes('QR')) return QrCode;
  if (t.includes('MULTI')) return Layers;
  return Globe;
}

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push('ellipsis-left');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);
  return pages;
}

export default function ScanHistoryView({
  scans = [],
  globalSearchQuery = '',
  onNavigateToScan,
  onDeleteScan,
  onLearnHowItWorks
}) {
  const [backendScans, setBackendScans] = useState([]);
  const [deletedIds, setDeletedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [selectedVerdict, setSelectedVerdict] = useState('All');
  const [dateRange, setDateRange] = useState('Last 30 days');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReportModal, setActiveReportModal] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [referenceNowMs, setReferenceNowMs] = useState(() => Date.now());

  const refreshBackendHistory = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const res = await getScanHistory();
      if (res && res.data && Array.isArray(res.data)) {
        setBackendScans(res.data);
      }
      setReferenceNowMs(Date.now());
    } catch (err) {
      const isNetworkIssue = !err?.response;
      if (!isNetworkIssue && err?.response?.status !== 401) {
        setFetchError(err?.friendlyMessage || 'Unable to refresh scan history from server.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    getScanHistory()
      .then((res) => {
        if (isMounted && res && res.data && Array.isArray(res.data)) {
          setBackendScans(res.data);
          setReferenceNowMs(Date.now());
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        const isNetworkIssue = !err?.response;
        if (!isNetworkIssue && err?.response?.status !== 401) {
          setFetchError(err?.friendlyMessage || 'Unable to load scan history from server.');
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Merge external scans (from parent state/localStorage) and backend scans, normalized & deduplicated
  const historyList = useMemo(() => {
    const mergedMap = new Map();
    const externalNormalized = (Array.isArray(scans) ? scans : []).map(normalizeScanRecord);
    const backendNormalized = (Array.isArray(backendScans) ? backendScans : []).map(normalizeScanRecord);

    for (const item of [...externalNormalized, ...backendNormalized]) {
      if (!item.id || deletedIds.has(item.id)) continue;
      if (!mergedMap.has(item.id)) {
        mergedMap.set(item.id, item);
      }
    }

    return Array.from(mergedMap.values()).sort((a, b) => {
      const timeA = a.parsedDate ? a.parsedDate.getTime() : 0;
      const timeB = b.parsedDate ? b.parsedDate.getTime() : 0;
      return timeB - timeA;
    });
  }, [scans, backendScans, deletedIds]);

  // Combine local history search and top-bar global search
  const effectiveSearch = (searchQuery || globalSearchQuery || '').trim().toLowerCase();

  // Filtered records (verdict + date range + search)
  const filteredList = useMemo(() => {
    const rangeConfig = DATE_RANGE_OPTIONS.find((opt) => opt.value === dateRange);
    const cutoffTime = rangeConfig?.days
      ? referenceNowMs - rangeConfig.days * 24 * 60 * 60 * 1000
      : null;

    return historyList.filter((item) => {
      const matchesVerdict =
        selectedVerdict === 'All' || item.verdict === selectedVerdict;

      const matchesDate =
        !cutoffTime ||
        !item.parsedDate ||
        item.parsedDate.getTime() >= cutoffTime;

      const matchesSearch =
        !effectiveSearch ||
        item.content.toLowerCase().includes(effectiveSearch) ||
        item.type.toLowerCase().includes(effectiveSearch) ||
        item.subType.toLowerCase().includes(effectiveSearch) ||
        item.verdict.toLowerCase().includes(effectiveSearch);

      return matchesVerdict && matchesDate && matchesSearch;
    });
  }, [historyList, selectedVerdict, dateRange, effectiveSearch, referenceNowMs]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedList = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredList.slice(start, start + PAGE_SIZE);
  }, [filteredList, safeCurrentPage]);

  // Real statistics and monthly counts from actual records
  const stats = useMemo(() => {
    const now = new Date(referenceNowMs);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let dangerCount = 0;
    let suspiciousCount = 0;
    let safeCount = 0;
    let monthlyTotal = 0;
    let monthlyDanger = 0;
    let monthlySafe = 0;

    for (const item of historyList) {
      const inCurrentMonth = item.parsedDate && item.parsedDate >= monthStart;
      if (inCurrentMonth) monthlyTotal += 1;

      if (item.verdict === 'Danger') {
        dangerCount += 1;
        if (inCurrentMonth) monthlyDanger += 1;
      } else if (item.verdict === 'Suspicious') {
        suspiciousCount += 1;
      } else {
        safeCount += 1;
        if (inCurrentMonth) monthlySafe += 1;
      }
    }

    const totalCount = historyList.length;
    const dangerPct = totalCount > 0 ? Math.round((dangerCount / totalCount) * 100) : 0;
    const suspiciousPct = totalCount > 0 ? Math.round((suspiciousCount / totalCount) * 100) : 0;
    const safePct = totalCount > 0 ? Math.round((safeCount / totalCount) * 100) : 0;

    return {
      totalCount,
      dangerCount,
      suspiciousCount,
      safeCount,
      monthlyTotal,
      monthlyDanger,
      monthlySafe,
      dangerPct,
      suspiciousPct,
      safePct
    };
  }, [historyList, referenceNowMs]);

  const handleCopySummary = (item) => {
    const summary = [
      'ScamSense AI Security Report',
      `Target: ${item.content}`,
      `Type: ${item.type}`,
      `Verdict: ${item.verdict} (${item.score}/100)`,
      `Date: ${item.date}`,
      'Indicators:',
      ...item.indicators.map((ind) => `- ${ind}`)
    ].join('\n');

    navigator.clipboard.writeText(summary);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000);
  };

  const handleDeleteRecord = async (id) => {
    setDeletedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setBackendScans((prev) => prev.filter((item) => String(item.id) !== id));
    setDeleteConfirmId(null);
    if (activeReportModal?.id === id) setActiveReportModal(null);

    try {
      await deleteScanHistory(id);
    } catch (err) {
      console.warn('Could not delete record from backend:', err);
    }
    if (onDeleteScan) onDeleteScan(id);
  };

  const handleExportCSV = () => {
    if (filteredList.length === 0) return;

    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['ID', 'Type', 'Input Content', 'Risk Score', 'Verdict', 'Date'];
    const rows = filteredList.map((item) => [
      escapeCell(item.id),
      escapeCell(item.type),
      escapeCell(item.content),
      escapeCell(item.score),
      escapeCell(item.verdict),
      escapeCell(item.date)
    ]);

    const csvString = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `scamsense_scan_history_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResetFilters = () => {
    setSelectedVerdict('All');
    setDateRange('All time');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    selectedVerdict !== 'All' || dateRange !== 'Last 30 days' || searchQuery !== '';

  const startIndex = filteredList.length === 0 ? 0 : (safeCurrentPage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safeCurrentPage * PAGE_SIZE, filteredList.length);
  const pageNumbers = getPageNumbers(safeCurrentPage, totalPages);

  return (
    <div className="flex flex-col gap-3 lg:gap-3.5 xl:gap-4 w-full lg:h-full min-h-0 animate-tab-panel">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-[25px] xl:text-[27px] font-extrabold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-none">
              Scan History
            </h1>
            {stats.totalCount > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] dark:bg-[#17243B] text-[#2563EB] dark:text-[#3982F6] border border-blue-200/80 dark:border-[#263650] tabular-nums">
                {stats.totalCount.toLocaleString()} {stats.totalCount === 1 ? 'record' : 'records'}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-[#A1AEC3] leading-relaxed">
            Track your past scans, risk assessments, and safety actions
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleExportCSV}
            disabled={filteredList.length === 0}
            title={filteredList.length === 0 ? 'No scan records to export' : 'Export filtered scan history to CSV'}
            className="h-9.5 px-3.5 rounded-xl border border-slate-200/95 dark:border-[#263650] bg-white/95 dark:bg-[#17243B] hover:bg-[#EFF6FF]/85 hover:border-blue-200 dark:hover:bg-[#1D2D4A] dark:hover:border-[#3982F6]/60 text-xs font-semibold text-slate-700 dark:text-[#F1F5FC] hover:text-[#1D4ED8] dark:hover:text-white flex items-center gap-2 transition-all duration-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:-translate-y-px cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:bg-white disabled:hover:border-slate-200/95 disabled:hover:text-slate-700 dark:disabled:hover:bg-[#17243B]"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 dark:text-[#A1AEC3]" />
            <span>Export History</span>
          </button>

          <button
            onClick={() => onNavigateToScan && onNavigateToScan()}
            className="h-9.5 px-4 rounded-xl bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:via-[#4338CA] hover:to-[#6D28D9] text-xs font-bold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.48)] dark:shadow-none hover:shadow-[0_12px_24px_-6px_rgba(79,70,229,0.56)] dark:hover:shadow-none ring-1 ring-inset ring-white/25 dark:ring-white/15 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>New Scan</span>
          </button>
        </div>
      </div>

      {/* 2. THREE EVENLY SIZED KPI STATISTICS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-3.5 xl:gap-4 shrink-0 items-stretch">
        {/* Total Scans Card */}
        <div className="relative overflow-hidden rounded-2xl p-3.5 lg:px-4.5 lg:py-3.5 xl:px-5 xl:py-4 bg-linear-to-br from-[#F5F3FF] via-[#EFF6FF]/75 to-white dark:bg-none dark:bg-[#111C32] border border-purple-200/75 dark:border-[#263650] shadow-[0_2px_10px_-4px_rgba(79,70,229,0.08)] dark:shadow-none flex flex-col justify-between gap-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-10px_rgba(79,70,229,0.18)] dark:hover:shadow-none hover:border-purple-300/90 dark:hover:border-[#6554F5]/60">
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-purple-400/12 blur-xl pointer-events-none dark:hidden" />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold text-slate-500 dark:text-[#A1AEC3] uppercase tracking-wider">
                Total Scans
              </div>
              <div className="text-[26px] lg:text-[28px] xl:text-[31px] font-extrabold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-none tabular-nums mt-1.5">
                {stats.totalCount.toLocaleString()}
              </div>
            </div>
            <div className="w-10 h-10 xl:w-11 xl:h-11 rounded-xl bg-linear-to-tr from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:bg-none dark:bg-[#17243B] dark:border dark:border-[#263650] text-white dark:text-[#6554F5] flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(79,70,229,0.38)] dark:shadow-none ring-1 ring-inset ring-white/25 dark:ring-0 shrink-0">
              <Scan className="w-5 h-5" />
            </div>
          </div>

          <div className="relative z-10 space-y-1.5">
            <div className="text-[11px] font-semibold flex items-center justify-between gap-2">
              {stats.totalCount === 0 ? (
                <span className="text-slate-500/80 dark:text-[#77869F]">No scans recorded yet</span>
              ) : stats.monthlyTotal > 0 ? (
                <span className="text-[#4F46E5] dark:text-[#3982F6] flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{stats.monthlyTotal} recorded this month</span>
                </span>
              ) : (
                <span className="text-slate-500 dark:text-[#A1AEC3]">0 scans this month</span>
              )}
              {stats.totalCount > 0 && (
                <span className="text-[10px] font-bold text-slate-400 dark:text-[#A1AEC3] tabular-nums">
                  {stats.safePct}% safe
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-purple-100/80 dark:bg-[#101B30] overflow-hidden flex">
              {stats.totalCount > 0 && (
                <>
                  <div
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${stats.safePct}%` }}
                  />
                  <div
                    className="h-full bg-orange-400 transition-all duration-500"
                    style={{ width: `${stats.suspiciousPct}%` }}
                  />
                  <div
                    className="h-full bg-[#4F46E5] dark:bg-[#6554F5] transition-all duration-500"
                    style={{ width: `${Math.max(0, 100 - stats.safePct - stats.suspiciousPct)}%` }}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Threats Blocked Card */}
        <div className="relative overflow-hidden rounded-2xl p-3.5 lg:px-4.5 lg:py-3.5 xl:px-5 xl:py-4 bg-linear-to-br from-emerald-50/95 via-emerald-50/40 to-white dark:bg-none dark:bg-[#111C32] border border-emerald-200/80 dark:border-[#263650] shadow-[0_2px_10px_-4px_rgba(16,185,129,0.08)] dark:shadow-none flex flex-col justify-between gap-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-10px_rgba(16,185,129,0.18)] dark:hover:shadow-none hover:border-emerald-300/90 dark:hover:border-[#34D399]/60">
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-emerald-400/12 blur-xl pointer-events-none dark:hidden" />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold text-slate-500 dark:text-[#A1AEC3] uppercase tracking-wider">
                Threats Blocked
              </div>
              <div className="text-[26px] lg:text-[28px] xl:text-[31px] font-extrabold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-none tabular-nums mt-1.5">
                {stats.dangerCount.toLocaleString()}
              </div>
            </div>
            <div className="w-10 h-10 xl:w-11 xl:h-11 rounded-xl bg-linear-to-tr from-emerald-600 to-emerald-500 dark:bg-none dark:bg-[#17243B] dark:border dark:border-[#263650] text-white dark:text-[#34D399] flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(16,185,129,0.38)] dark:shadow-none ring-1 ring-inset ring-white/25 dark:ring-0 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>

          <div className="relative z-10 space-y-1.5">
            <div className="text-[11px] font-semibold flex items-center justify-between gap-2">
              {stats.totalCount === 0 ? (
                <span className="text-slate-500/80 dark:text-[#77869F]">No threats detected</span>
              ) : stats.monthlyDanger > 0 ? (
                <span className="text-emerald-600 dark:text-[#34D399] flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{stats.monthlyDanger} blocked this month</span>
                </span>
              ) : stats.dangerCount === 0 ? (
                <span className="text-emerald-600 dark:text-[#34D399]">0 high-risk threats</span>
              ) : (
                <span className="text-slate-500 dark:text-[#A1AEC3]">
                  {stats.dangerPct}% of total scans
                </span>
              )}
              {stats.totalCount > 0 && (
                <span className="text-[10px] font-bold text-emerald-600/80 dark:text-[#34D399] tabular-nums">
                  {stats.dangerPct}%
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-emerald-100/80 dark:bg-[#101B30] overflow-hidden">
              <div
                className="h-full rounded-full bg-linear-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
                style={{ width: `${stats.dangerPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Safe Links Card */}
        <div className="relative overflow-hidden rounded-2xl p-3.5 lg:px-4.5 lg:py-3.5 xl:px-5 xl:py-4 bg-linear-to-br from-orange-50/95 via-amber-50/40 to-white dark:bg-none dark:bg-[#111C32] border border-orange-200/80 dark:border-[#263650] shadow-[0_2px_10px_-4px_rgba(249,115,22,0.08)] dark:shadow-none flex flex-col justify-between gap-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-10px_rgba(249,115,22,0.18)] dark:hover:shadow-none hover:border-orange-300/90 dark:hover:border-[#FB923C]/60">
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-orange-400/12 blur-xl pointer-events-none dark:hidden" />
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold text-slate-500 dark:text-[#A1AEC3] uppercase tracking-wider">
                Safe Links
              </div>
              <div className="text-[26px] lg:text-[28px] xl:text-[31px] font-extrabold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-none tabular-nums mt-1.5">
                {stats.safeCount.toLocaleString()}
              </div>
            </div>
            <div className="w-10 h-10 xl:w-11 xl:h-11 rounded-xl bg-linear-to-tr from-orange-500 to-amber-500 dark:bg-none dark:bg-[#17243B] dark:border dark:border-[#263650] text-white dark:text-[#FB923C] flex items-center justify-center shadow-[0_6px_14px_-4px_rgba(249,115,22,0.38)] dark:shadow-none ring-1 ring-inset ring-white/25 dark:ring-0 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>

          <div className="relative z-10 space-y-1.5">
            <div className="text-[11px] font-semibold flex items-center justify-between gap-2">
              {stats.totalCount === 0 ? (
                <span className="text-slate-500/80 dark:text-[#77869F]">No verified links yet</span>
              ) : stats.monthlySafe > 0 ? (
                <span className="text-orange-600 dark:text-[#FB923C] flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{stats.monthlySafe} verified this month</span>
                </span>
              ) : stats.safeCount === 0 ? (
                <span className="text-slate-500 dark:text-[#A1AEC3]">0 safe results yet</span>
              ) : (
                <span className="text-slate-500 dark:text-[#A1AEC3]">
                  {stats.safePct}% clean rate
                </span>
              )}
              {stats.totalCount > 0 && (
                <span className="text-[10px] font-bold text-orange-600/80 dark:text-[#FB923C] tabular-nums">
                  {stats.safePct}%
                </span>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-orange-100/80 dark:bg-[#101B30] overflow-hidden">
              <div
                className="h-full rounded-full bg-linear-to-r from-orange-500 to-amber-400 transition-all duration-500"
                style={{ width: `${stats.safePct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. FILTERS & SEARCH TOOLBAR */}
      <div className="rounded-2xl bg-white/95 dark:bg-[#111C32] border border-slate-200/85 dark:border-[#263650] px-3 py-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.04)] dark:shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 shrink-0">
        {/* Verdict Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="group" aria-label="Filter scans by verdict">
          {[
            {
              key: 'All',
              label: 'All',
              count: stats.totalCount,
              dotClass: null,
              activeClass: 'bg-linear-to-r from-[#1E293B] to-[#0F172A] dark:from-[#3982F6] dark:to-[#6554F5] text-white border-transparent shadow-sm dark:shadow-none',
              inactiveClass: 'bg-[#F8FAFF] dark:bg-[#17243B] text-slate-700 dark:text-[#A1AEC3] border-slate-200/90 dark:border-[#263650] hover:bg-[#EFF6FF] hover:border-blue-200 hover:text-[#1E40AF] dark:hover:bg-[#1D2D4A] dark:hover:text-[#F1F5FC]',
              inactiveBadgeClass: 'bg-white dark:bg-[#111C32] text-slate-600 dark:text-[#A1AEC3] border border-slate-200/80 dark:border-[#263650]'
            },
            {
              key: 'Safe',
              label: 'Safe',
              count: stats.safeCount,
              dotClass: 'bg-emerald-500',
              activeClass: 'bg-emerald-600 dark:bg-emerald-500 text-white border-transparent shadow-sm shadow-emerald-600/20 dark:shadow-none',
              inactiveClass: 'bg-[#F8FAFF] dark:bg-[#17243B] text-emerald-700 dark:text-[#34D399] border-emerald-200/85 dark:border-[#263650] hover:bg-emerald-50/90 hover:border-emerald-300 dark:hover:bg-[#1D2D4A]',
              inactiveBadgeClass: 'bg-emerald-50 dark:bg-[#111C32] text-emerald-700 dark:text-[#34D399] border border-emerald-200/70 dark:border-[#263650]'
            },
            {
              key: 'Suspicious',
              label: 'Suspicious',
              count: stats.suspiciousCount,
              dotClass: 'bg-orange-500',
              activeClass: 'bg-orange-500 dark:bg-amber-500 text-white border-transparent shadow-sm shadow-orange-500/20 dark:shadow-none',
              inactiveClass: 'bg-[#F8FAFF] dark:bg-[#17243B] text-orange-700 dark:text-[#FB923C] border-orange-200/85 dark:border-[#263650] hover:bg-orange-50/90 hover:border-orange-300 dark:hover:bg-[#1D2D4A]',
              inactiveBadgeClass: 'bg-orange-50 dark:bg-[#111C32] text-orange-700 dark:text-[#FB923C] border border-orange-200/70 dark:border-[#263650]'
            },
            {
              key: 'Danger',
              label: 'Danger',
              count: stats.dangerCount,
              dotClass: 'bg-red-500',
              activeClass: 'bg-red-600 dark:bg-rose-500 text-white border-transparent shadow-sm shadow-red-600/20 dark:shadow-none',
              inactiveClass: 'bg-[#F8FAFF] dark:bg-[#17243B] text-red-700 dark:text-[#F87171] border-red-200/85 dark:border-[#263650] hover:bg-red-50/90 hover:border-red-300 dark:hover:bg-[#1D2D4A]',
              inactiveBadgeClass: 'bg-red-50 dark:bg-[#111C32] text-red-700 dark:text-[#F87171] border border-red-200/70 dark:border-[#263650]'
            }
          ].map((btn) => {
            const isActive = selectedVerdict === btn.key;
            return (
              <button
                key={btn.key}
                onClick={() => {
                  setSelectedVerdict(btn.key);
                  setCurrentPage(1);
                }}
                aria-pressed={isActive}
                className={`h-9 px-3 rounded-xl border text-xs font-semibold transition-all duration-200 flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 active:scale-[0.98] ${
                  isActive ? btn.activeClass : btn.inactiveClass
                }`}
              >
                {btn.dotClass && (
                  <span
                    className={`w-2 h-2 rounded-full transition-transform ${isActive ? 'bg-white scale-105' : btn.dotClass}`}
                  />
                )}
                <span>{btn.label}</span>
                <span
                  className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums transition-colors ${
                    isActive
                      ? 'bg-white/22 text-white'
                      : btn.inactiveBadgeClass
                  }`}
                >
                  {btn.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Date-Range Dropdown & History Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-[#A1AEC3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by date range"
              className="w-full sm:w-auto h-9 pl-8.5 pr-8 rounded-xl border border-slate-200/90 dark:border-[#263650] bg-[#F8FAFF] dark:bg-[#101B30] text-xs font-semibold text-slate-700 dark:text-[#F1F5FC] hover:bg-white hover:border-indigo-200 dark:hover:border-[#3982F6]/60 focus:bg-white dark:focus:bg-[#101B30] focus:outline-hidden focus:ring-3 focus:ring-[#2563EB]/12 dark:focus:ring-[#6554F5]/25 focus:border-[#4F46E5] dark:focus:border-[#6554F5] appearance-none cursor-pointer transition-all duration-200"
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-[#A1AEC3] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative w-full sm:w-60 xl:w-68 group">
            <Search className="w-3.5 h-3.5 text-slate-400 group-focus-within:text-[#4F46E5] dark:text-[#77869F] dark:group-focus-within:text-[#3982F6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors duration-200" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search in history..."
              aria-label="Search scan history"
              className="w-full h-9 pl-8.5 pr-8 rounded-xl border border-slate-200/90 dark:border-[#263650] bg-[#F8FAFF] dark:bg-[#101B30] text-xs text-slate-900 dark:text-[#F1F5FC] placeholder-slate-400 dark:placeholder-[#77869F] hover:bg-white hover:border-indigo-200 dark:hover:border-[#3982F6]/60 focus:bg-white dark:focus:bg-[#101B30] focus:outline-hidden focus:ring-3 focus:ring-[#2563EB]/12 dark:focus:ring-[#6554F5]/25 focus:border-[#4F46E5] dark:focus:border-[#6554F5] transition-all duration-200"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Clear history search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-[#17243B] dark:hover:text-[#F1F5FC] transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Non-blocking error alert if backend fetch failed */}
      {fetchError && (
        <div className="px-4 py-2.5 rounded-xl bg-red-50/90 dark:bg-[#2A1520] border border-red-200 dark:border-[#7F1D1D]/60 text-xs text-red-700 dark:text-[#F87171] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="truncate">{fetchError}</span>
          </div>
          <button
            onClick={refreshBackendHistory}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#17243B] border border-red-200 dark:border-[#263650] font-semibold hover:bg-red-50 dark:hover:bg-[#1D2D4A] transition cursor-pointer shrink-0 flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 4. SCAN HISTORY DATA TABLE CARD */}
      <div className="bg-white dark:bg-[#111C32] rounded-2xl border border-slate-200/90 dark:border-[#263650] shadow-[0_6px_24px_-8px_rgba(15,23,42,0.07)] dark:shadow-none flex-1 min-h-[220px] lg:min-h-0 flex flex-col overflow-hidden">
        {loading && historyList.length === 0 ? (
          /* Loading State */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-linear-to-br from-[#EFF6FF] to-[#F5F3FF] dark:bg-none dark:bg-[#17243B] border border-indigo-100 dark:border-[#263650] flex items-center justify-center mb-3 shadow-xs dark:shadow-none">
              <RefreshCw className="w-5 h-5 text-[#4F46E5] dark:text-[#6554F5] animate-spin" />
            </div>
            <div className="text-sm font-bold text-slate-800 dark:text-[#F1F5FC]">
              Loading Scan History...
            </div>
            <p className="text-xs text-slate-500 dark:text-[#A1AEC3] mt-1">
              Retrieving your encrypted security records.
            </p>
          </div>
        ) : historyList.length === 0 ? (
          /* True Zero-Records Premium Empty State */
          <div className="relative flex-1 flex flex-col items-center justify-center px-6 py-6 sm:py-8 text-center overflow-hidden">
            {/* Subtle blue & purple ambient background accents (light mode only) */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center dark:hidden">
              <div className="w-64 h-64 rounded-full bg-linear-to-tr from-[#2563EB]/8 via-[#6366F1]/8 to-[#7C3AED]/10 blur-3xl" />
            </div>

            {/* Shield & History Illustration */}
            <div className="relative z-10 mb-4 flex items-center justify-center">
              <div className="w-24 h-24 rounded-full border border-dashed border-indigo-200/85 dark:border-[#263650] flex items-center justify-center bg-linear-to-b from-[#EFF6FF]/60 to-[#F5F3FF]/60 dark:bg-none dark:bg-[#0D172B]">
                <div className="relative">
                  <div className="w-16 h-16 rounded-2xl bg-linear-to-br from-white via-[#F5F7FF] to-[#EEF2FF] dark:bg-none dark:bg-[#17243B] border border-indigo-100/90 dark:border-[#263650] shadow-[0_10px_24px_-8px_rgba(79,70,229,0.28)] dark:shadow-none flex items-center justify-center">
                    <ShieldCheck className="w-8 h-8 text-[#4F46E5] dark:text-[#3982F6]" />
                  </div>
                  <div className="w-7 h-7 rounded-xl bg-linear-to-tr from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center absolute -bottom-1.5 -right-1.5 shadow-md shadow-indigo-500/30 dark:shadow-none ring-2 ring-white dark:ring-[#111C32]">
                    <History className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
              <span className="absolute -top-0.5 right-1 w-2 h-2 rounded-full bg-[#2563EB]/70 dark:bg-[#3982F6]/70" />
              <span className="absolute bottom-1 -left-0.5 w-1.5 h-1.5 rounded-full bg-[#7C3AED]/70 dark:bg-[#6554F5]/70" />
            </div>

            <div className="relative z-10 max-w-md space-y-1.5">
              <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight">
                No Scan History Yet
              </h3>
              <p className="text-xs sm:text-[13px] text-slate-500 dark:text-[#A1AEC3] leading-relaxed">
                Your scan activity will appear here once you start analyzing URLs, messages, and suspicious content.
              </p>
            </div>

            <div className="relative z-10 mt-5 flex flex-col items-center gap-2.5">
              <button
                onClick={() => onNavigateToScan && onNavigateToScan()}
                className="group h-10 px-5 rounded-xl bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:via-[#4338CA] hover:to-[#6D28D9] text-xs font-bold text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.48)] dark:shadow-none hover:shadow-[0_12px_24px_-6px_rgba(79,70,229,0.58)] dark:hover:shadow-none ring-1 ring-inset ring-white/25 dark:ring-white/15 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer inline-flex items-center gap-2"
              >
                <span>Start Your First Scan</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>

              {onLearnHowItWorks && (
                <button
                  onClick={onLearnHowItWorks}
                  className="text-[11.5px] font-semibold text-slate-500 dark:text-[#A1AEC3] hover:text-[#2563EB] dark:hover:text-[#3982F6] transition-colors cursor-pointer underline-offset-4 hover:underline"
                >
                  Learn how scanning works
                </button>
              )}
            </div>
          </div>
        ) : filteredList.length === 0 ? (
          /* Filtered Empty State */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F8FAFF] dark:bg-[#17243B] border border-slate-200/80 dark:border-[#263650] text-slate-400 dark:text-[#A1AEC3] flex items-center justify-center mb-3 shadow-2xs dark:shadow-none">
              <Search className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-[#F1F5FC]">
              No matching scan records
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#A1AEC3] mt-1 max-w-sm">
              Try adjusting your verdict filter, date range, or search query to see more results.
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="mt-4 h-8.5 px-3.5 rounded-xl border border-slate-200 dark:border-[#263650] bg-white dark:bg-[#17243B] hover:bg-[#EFF6FF]/80 hover:border-blue-200 dark:hover:bg-[#1D2D4A] text-xs font-semibold text-[#2563EB] dark:text-[#3982F6] transition cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          /* 5-Column Responsive Data Table */
          <div className="flex-1 min-h-0 overflow-auto dashboard-scroll">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#F8FAFF]/95 dark:bg-[#17243B] backdrop-blur-xs dark:backdrop-blur-none border-b border-slate-200/85 dark:border-[#263650]">
                <tr className="text-[11px] font-bold text-slate-500 dark:text-[#A1AEC3] uppercase tracking-wider">
                  <th scope="col" className="py-2.5 pl-5 pr-3 w-[40%]">Input / Type</th>
                  <th scope="col" className="py-2.5 px-3 w-[16%]">Risk Score</th>
                  <th scope="col" className="py-2.5 px-3 w-[14%]">Verdict</th>
                  <th scope="col" className="py-2.5 px-3 w-[15%]">Date</th>
                  <th scope="col" className="py-2.5 pl-3 pr-5 text-right w-[15%]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/90 dark:divide-[#263650] text-sm">
                {paginatedList.map((item) => {
                  const isDanger = item.verdict === 'Danger';
                  const isSuspicious = item.verdict === 'Suspicious';
                  const TypeIcon = getTypeIcon(item.type);

                  const scoreBarColor = isDanger
                    ? 'bg-red-500 dark:bg-[#F87171]'
                    : isSuspicious
                    ? 'bg-orange-500 dark:bg-[#FB923C]'
                    : 'bg-emerald-500 dark:bg-[#34D399]';

                  const scoreTextColor = isDanger
                    ? 'text-red-600 dark:text-[#F87171]'
                    : isSuspicious
                    ? 'text-orange-600 dark:text-[#FB923C]'
                    : 'text-emerald-600 dark:text-[#34D399]';

                  const verdictBadgeStyle = isDanger
                    ? 'bg-red-50 text-red-700 border-red-200/80 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60'
                    : isSuspicious
                    ? 'bg-orange-50 text-orange-700 border-orange-200/80 dark:bg-[#271E14] dark:text-[#FB923C] dark:border-[#78350F]/60'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#065F46]/60';

                  const verdictDotStyle = isDanger
                    ? 'bg-red-500 dark:bg-[#F87171]'
                    : isSuspicious
                    ? 'bg-orange-500 dark:bg-[#FB923C]'
                    : 'bg-emerald-500 dark:bg-[#34D399]';

                  const typeIconBg = isDanger
                    ? 'bg-red-50 text-red-600 border-red-100 dark:bg-[#17243B] dark:text-[#F87171] dark:border-[#263650]'
                    : isSuspicious
                    ? 'bg-orange-50 text-orange-600 border-orange-100 dark:bg-[#17243B] dark:text-[#FB923C] dark:border-[#263650]'
                    : 'bg-[#EFF6FF] text-[#2563EB] border-blue-100 dark:bg-[#17243B] dark:text-[#3982F6] dark:border-[#263650]';

                  return (
                    <tr
                      key={item.id}
                      className="group transition-colors duration-150 hover:bg-[#F5F8FF]/90 dark:hover:bg-[#17243B]/70"
                    >
                      {/* Column 1: Input / Type */}
                      <td className="py-2.5 xl:py-3 pl-5 pr-3 max-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${typeIconBg}`}
                          >
                            <TypeIcon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div
                              className="text-[13px] font-semibold text-slate-900 dark:text-[#F1F5FC] truncate font-mono"
                              title={item.content}
                            >
                              {item.content}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-[#77869F] font-medium truncate mt-0.5">
                              {item.subType}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Risk Score */}
                      <td className="py-2.5 xl:py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-16 h-1.5 rounded-full bg-slate-100 dark:bg-[#101B30] overflow-hidden shrink-0">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${scoreBarColor}`}
                              style={{ width: `${Math.max(4, item.score)}%` }}
                            />
                          </div>
                          <span className={`text-xs font-bold tabular-nums ${scoreTextColor}`}>
                            {item.score}/100
                          </span>
                        </div>
                      </td>

                      {/* Column 3: Verdict */}
                      <td className="py-2.5 xl:py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${verdictBadgeStyle}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${verdictDotStyle}`} />
                          <span>{item.verdict}</span>
                        </span>
                      </td>

                      {/* Column 4: Date */}
                      <td className="py-2.5 xl:py-3 px-3 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-700 dark:text-[#F1F5FC]">
                          {item.formattedDate}
                        </div>
                        {item.formattedTime && (
                          <div className="text-[11px] text-slate-400 dark:text-[#77869F]">
                            {item.formattedTime}
                          </div>
                        )}
                      </td>

                      {/* Column 5: Actions */}
                      <td className="py-2.5 xl:py-3 pl-3 pr-5 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setActiveReportModal(item)}
                            className="h-8 px-3 rounded-lg border border-blue-200/80 dark:border-[#263650] bg-white dark:bg-[#17243B] hover:bg-[#EFF6FF] hover:border-blue-300 dark:hover:bg-[#1D2D4A] dark:hover:border-[#3982F6]/60 text-[11px] font-bold text-[#2563EB] dark:text-[#3982F6] transition-all duration-150 cursor-pointer shadow-2xs dark:shadow-none"
                          >
                            View Report
                          </button>

                          <button
                            onClick={() => handleCopySummary(item)}
                            className="w-8 h-8 rounded-lg text-slate-400 dark:text-[#A1AEC3] hover:text-slate-700 dark:hover:text-[#F1F5FC] hover:bg-slate-100 dark:hover:bg-[#17243B] flex items-center justify-center transition cursor-pointer"
                            title="Copy Summary"
                            aria-label="Copy report summary"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {deleteConfirmId === item.id ? (
                            <div className="flex items-center gap-1 bg-red-50 dark:bg-[#2A1520] border border-red-200 dark:border-[#7F1D1D]/60 rounded-lg px-1.5 py-0.5">
                              <button
                                onClick={() => handleDeleteRecord(item.id)}
                                className="text-[10px] font-bold text-red-600 dark:text-[#F87171] hover:underline cursor-pointer px-1"
                              >
                                Delete
                              </button>
                              <button
                                onClick={() => setDeleteConfirmId(null)}
                                className="text-[10px] font-semibold text-slate-500 dark:text-[#A1AEC3] hover:text-slate-700 cursor-pointer px-1"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="w-8 h-8 rounded-lg text-slate-400 dark:text-[#A1AEC3] hover:text-red-600 dark:hover:text-[#F87171] hover:bg-red-50 dark:hover:bg-[#17243B] flex items-center justify-center transition cursor-pointer"
                              title="Delete Record"
                              aria-label="Delete scan record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TABLE FOOTER & PAGINATION */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFF]/90 dark:bg-[#17243B] border-t border-slate-200/80 dark:border-[#263650] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-500 dark:text-[#A1AEC3] font-medium shrink-0">
          <div>
            {filteredList.length === 0 ? (
              <span>Showing 0 results</span>
            ) : (
              <span>
                Showing <span className="font-bold text-slate-700 dark:text-[#F1F5FC]">{startIndex}–{endIndex}</span> of{' '}
                <span className="font-bold text-slate-700 dark:text-[#F1F5FC]">{filteredList.length.toLocaleString()}</span>{' '}
                {filteredList.length === 1 ? 'result' : 'results'}
              </span>
            )}
          </div>

          {filteredList.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                disabled={safeCurrentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(Math.min(p, totalPages) - 1, 1))}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#263650] bg-white dark:bg-[#111C32] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1 text-slate-700 dark:text-[#F1F5FC] font-semibold transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              {pageNumbers.map((page) =>
                typeof page === 'string' ? (
                  <span key={page} className="px-1.5 text-slate-400 dark:text-[#77869F]">
                    ...
                  </span>
                ) : (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    aria-current={safeCurrentPage === page ? 'page' : undefined}
                    className={`w-8 h-8 rounded-lg font-bold transition cursor-pointer tabular-nums ${
                      safeCurrentPage === page
                        ? 'bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white shadow-xs dark:shadow-none'
                        : 'bg-white dark:bg-[#111C32] border border-slate-200 dark:border-[#263650] text-slate-700 dark:text-[#F1F5FC] hover:bg-slate-50 dark:hover:bg-[#1D2D4A]'
                    }`}
                  >
                    {page}
                  </button>
                )
              )}

              <button
                disabled={safeCurrentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#263650] bg-white dark:bg-[#111C32] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1 text-slate-700 dark:text-[#F1F5FC] font-semibold transition"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* DETAILED REPORT MODAL */}
      {activeReportModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 dark:bg-[#080F1F]/80 backdrop-blur-xs dark:backdrop-blur-none flex items-center justify-center p-4"
          onClick={() => setActiveReportModal(null)}
        >
          <div
            className="bg-white dark:bg-[#111C32] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 dark:border-[#263650] space-y-5 animate-tab-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#263650] pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-linear-to-tr from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-[#F1F5FC]">
                    Historical Scan Record
                  </h3>
                  <div className="text-[11px] text-slate-400 dark:text-[#77869F] font-mono truncate">
                    ID: {activeReportModal.id} • {activeReportModal.date}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setActiveReportModal(null)}
                aria-label="Close report modal"
                className="p-2 rounded-xl text-slate-400 dark:text-[#A1AEC3] hover:text-slate-600 dark:hover:text-[#F1F5FC] hover:bg-slate-100 dark:hover:bg-[#17243B] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#77869F]">
                Inspected Content ({activeReportModal.type})
              </span>
              <div className="p-3 bg-[#F8FAFF] dark:bg-[#17243B] rounded-xl border border-slate-200 dark:border-[#263650] font-mono text-xs text-slate-800 dark:text-[#F1F5FC] break-all">
                {activeReportModal.content}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-3.5 rounded-xl bg-[#F8FAFF] dark:bg-[#17243B] border border-slate-200/80 dark:border-[#263650]">
                <div className="text-[11px] text-slate-500 dark:text-[#A1AEC3] font-semibold">
                  Classification
                </div>
                <div
                  className={`text-lg font-extrabold mt-0.5 ${
                    activeReportModal.verdict === 'Danger'
                      ? 'text-red-600 dark:text-[#F87171]'
                      : activeReportModal.verdict === 'Suspicious'
                      ? 'text-orange-600 dark:text-[#FB923C]'
                      : 'text-emerald-600 dark:text-[#34D399]'
                  }`}
                >
                  {activeReportModal.verdict}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F8FAFF] dark:bg-[#17243B] border border-slate-200/80 dark:border-[#263650]">
                <div className="text-[11px] text-slate-500 dark:text-[#A1AEC3] font-semibold">
                  Risk Score
                </div>
                <div
                  className={`text-lg font-extrabold mt-0.5 tabular-nums ${
                    activeReportModal.score >= 70
                      ? 'text-red-600 dark:text-[#F87171]'
                      : activeReportModal.score >= 35
                      ? 'text-orange-600 dark:text-[#FB923C]'
                      : 'text-emerald-600 dark:text-[#34D399]'
                  }`}
                >
                  {activeReportModal.score} / 100
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-slate-700 dark:text-[#F1F5FC] uppercase tracking-wider">
                Evidence Indicators
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-[#A1AEC3]">
                {activeReportModal.indicators.map((ind, i) => (
                  <li
                    key={i}
                    className={`flex items-start gap-2 p-2.5 rounded-xl border ${
                      activeReportModal.verdict === 'Danger'
                        ? 'bg-red-50/70 dark:bg-[#2A1520] border-red-100 dark:border-[#7F1D1D]/60'
                        : activeReportModal.verdict === 'Suspicious'
                        ? 'bg-orange-50/70 dark:bg-[#271E14] border-orange-100 dark:border-[#78350F]/60'
                        : 'bg-blue-50/60 dark:bg-[#17243B] border-blue-100 dark:border-[#263650]'
                    }`}
                  >
                    <span
                      className={`font-bold ${
                        activeReportModal.verdict === 'Danger'
                          ? 'text-red-600 dark:text-[#F87171]'
                          : activeReportModal.verdict === 'Suspicious'
                          ? 'text-orange-600 dark:text-[#FB923C]'
                          : 'text-[#2563EB] dark:text-[#3982F6]'
                      }`}
                    >
                      •
                    </span>
                    <span>{ind}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-[#0F2622] border border-emerald-200/80 dark:border-[#065F46]/60 text-xs text-emerald-900 dark:text-[#34D399]">
              <div className="font-bold">Recommended Guidance:</div>
              <p className="mt-0.5 text-emerald-800 dark:text-[#A1AEC3] leading-relaxed">
                {activeReportModal.recommendation}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                onClick={() => handleCopySummary(activeReportModal)}
                className="h-9 px-4 rounded-xl border border-slate-200 dark:border-[#263650] dark:bg-[#17243B] text-xs font-bold text-slate-700 dark:text-[#F1F5FC] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] transition cursor-pointer flex items-center gap-1.5"
              >
                {copiedId === activeReportModal.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>
              <button
                onClick={() => setActiveReportModal(null)}
                className="h-9 px-5 rounded-xl bg-linear-to-r from-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#4338CA] hover:to-[#6D28D9] text-white text-xs font-bold transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { ScanHistoryView as ScanHistory };

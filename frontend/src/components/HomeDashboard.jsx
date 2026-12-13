import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  Scan,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Link2,
  MessageSquare,
  Mail,
  Phone,
  Search,
  X,
  Activity,
  ListChecks,
  Gauge,
  Copy,
  Check,
  Clock,
  ExternalLink,
  Bug,
  Coins,
  Shield
} from 'lucide-react';

const SCAN_TABS = [
  { id: 'URL', label: 'URL', icon: Link2 },
  { id: 'Message', label: 'Message (SMS)', icon: MessageSquare },
  { id: 'Email', label: 'Email', icon: Mail },
  { id: 'Phone', label: 'Phone Number', icon: Phone }
];

const SAMPLE_INPUTS = [
  {
    type: 'URL',
    tag: 'URL',
    label: 'https://fake-login.com',
    value: 'https://fake-login.com'
  },
  {
    type: 'Message',
    tag: 'SMS',
    label: 'whatsapp scam promo',
    value: 'whatsapp scam promo'
  }
];

const THREAT_PREVIEWS = [
  {
    id: 'threat-whatsapp',
    category: 'PHISHING',
    title: 'WhatsApp Giveaways',
    description: 'Fake prize & reward links spreading through forwarded messaging loops.',
    icon: ShieldAlert,
    cardBg: 'bg-red-50/55 dark:bg-[#17243B] border-red-200/75 dark:border-[#263650] hover:border-red-300 dark:hover:border-[#F87171]/60',
    badgeClass: 'bg-red-100/90 dark:bg-[#2A1520] text-red-700 dark:text-[#F87171] border-red-200/80 dark:border-[#7F1D1D]/60',
    iconBg: 'bg-red-100 dark:bg-[#111C32] text-red-600 dark:text-[#F87171] dark:border dark:border-[#263650]'
  },
  {
    id: 'threat-crypto',
    category: 'INVESTMENT',
    title: 'Crypto Fraud',
    description: 'Fake trading platforms promising guaranteed high daily returns.',
    icon: Coins,
    cardBg: 'bg-amber-50/55 dark:bg-[#17243B] border-amber-200/75 dark:border-[#263650] hover:border-amber-300 dark:hover:border-[#FB923C]/60',
    badgeClass: 'bg-amber-100/90 dark:bg-[#271E14] text-amber-800 dark:text-[#FB923C] border-amber-200/80 dark:border-[#78350F]/60',
    iconBg: 'bg-amber-100 dark:bg-[#111C32] text-amber-700 dark:text-[#FB923C] dark:border dark:border-[#263650]'
  },
  {
    id: 'threat-apk',
    category: 'MALWARE',
    title: 'Malware APKs',
    description: 'Malicious Android packages posing as official banking & utility tools.',
    icon: Bug,
    cardBg: 'bg-purple-50/55 dark:bg-[#17243B] border-purple-200/75 dark:border-[#263650] hover:border-purple-300 dark:hover:border-[#6554F5]/60',
    badgeClass: 'bg-purple-100/90 dark:bg-[#1D1B3A] text-purple-700 dark:text-[#A78BFA] border-purple-200/80 dark:border-[#6554F5]/40',
    iconBg: 'bg-purple-100 dark:bg-[#111C32] text-purple-700 dark:text-[#A78BFA] dark:border dark:border-[#263650]'
  }
];

function getVerdictMeta(scan) {
  const score = Number(scan?.score ?? 0);
  const raw = String(scan?.verdict || '').toLowerCase();
  const isDanger =
    raw === 'high risk' ||
    raw === 'danger' ||
    raw === 'dangerous' ||
    raw === 'scam' ||
    score >= 70;
  const isSuspicious = !isDanger && (raw === 'suspicious' || (score >= 35 && score < 70));

  if (isDanger) {
    return {
      label: 'Dangerous',
      subtitle: 'High threat risk detected',
      pillClass: 'bg-red-50 dark:bg-[#2A1520] text-red-700 dark:text-[#F87171] border-red-200 dark:border-[#7F1D1D]/60',
      bannerBg: 'bg-red-50/70 dark:bg-[#17243B] border-red-200/80 dark:border-[#263650]',
      strokeColor: '#EF4444',
      dotClass: 'bg-red-500',
      scoreTextClass: 'text-red-600 dark:text-[#F87171]'
    };
  }
  if (isSuspicious) {
    return {
      label: 'Suspicious',
      subtitle: 'Caution advised — anomalous signals',
      pillClass: 'bg-amber-50 dark:bg-[#271E14] text-amber-700 dark:text-[#FB923C] border-amber-200 dark:border-[#78350F]/60',
      bannerBg: 'bg-amber-50/70 dark:bg-[#17243B] border-amber-200/80 dark:border-[#263650]',
      strokeColor: '#F59E0B',
      dotClass: 'bg-amber-500',
      scoreTextClass: 'text-amber-600 dark:text-[#FB923C]'
    };
  }
  return {
    label: 'Safe',
    subtitle: 'No critical threats identified',
    pillClass: 'bg-emerald-50 dark:bg-[#0F2622] text-emerald-700 dark:text-[#34D399] border-emerald-200 dark:border-[#065F46]/60',
    bannerBg: 'bg-emerald-50/70 dark:bg-[#17243B] border-emerald-200/80 dark:border-[#263650]',
    strokeColor: '#10B981',
    dotClass: 'bg-emerald-500',
    scoreTextClass: 'text-emerald-600 dark:text-[#34D399]'
  };
}

function getInputConfig(scanType) {
  switch (scanType) {
    case 'Message':
      return {
        inputType: 'text',
        icon: MessageSquare,
        placeholder: 'Paste suspicious SMS, WhatsApp, or direct message...'
      };
    case 'Email':
      return {
        inputType: 'text',
        icon: Mail,
        placeholder: 'Paste suspicious email body, subject line, or headers...'
      };
    case 'Phone':
      return {
        inputType: 'tel',
        icon: Phone,
        placeholder: 'Enter phone number (e.g. 98765 43210)...'
      };
    case 'URL':
    default:
      return {
        inputType: 'url',
        icon: Link2,
        placeholder: 'Paste a suspicious URL (e.g. https://secure-pay-verify.net)...'
      };
  }
}

export default function HomeDashboard({
  totalScans,
  threatsDetected,
  suspiciousCount,
  safeCount,
  scanType,
  setScanType,
  inputValue,
  setInputValue,
  emailSender,
  setEmailSender,
  phoneCountry,
  setPhoneCountry,
  isScanning,
  scanError,
  setScanError,
  selectedScan,
  onClearSelectedScan,
  onRunScan,
  onOpenWorkspace,
  onOpenThreatIntel,
  onOpenHistory
}) {
  const [copiedSummary, setCopiedSummary] = useState(false);

  const inputConfig = getInputConfig(scanType);
  const ActiveInputIcon = inputConfig.icon;
  const verdictMeta = selectedScan ? getVerdictMeta(selectedScan) : null;

  const kpiCards = [
    {
      label: 'Total Scans',
      value: totalScans,
      support:
        totalScans === 0
          ? 'Ready for first scan'
          : `${totalScans} completed ${totalScans === 1 ? 'analysis' : 'analyses'}`,
      icon: Scan,
      cardClass:
        'bg-linear-to-br from-white via-white to-blue-50/70 dark:bg-none dark:bg-[#111C32] border-slate-200/90 dark:border-[#263650] hover:border-blue-300/90 dark:hover:border-[#3982F6]/60',
      valueClass: 'text-slate-900 dark:text-[#F1F5FC]',
      iconWrapClass:
        'bg-blue-50/90 dark:bg-[#17243B] text-[#2563EB] dark:text-[#3982F6] border-blue-200/80 dark:border-[#263650]'
    },
    {
      label: 'Threats Detected',
      value: threatsDetected,
      support:
        totalScans === 0
          ? 'No threats recorded'
          : threatsDetected === 0
          ? 'No high-risk threats'
          : `${Math.round((threatsDetected / totalScans) * 100)}% of total scans`,
      icon: ShieldAlert,
      cardClass:
        'bg-linear-to-br from-white via-white to-red-50/60 dark:bg-none dark:bg-[#111C32] border-slate-200/90 dark:border-[#263650] hover:border-red-300/85 dark:hover:border-[#F87171]/60',
      valueClass: 'text-red-600 dark:text-[#F87171]',
      iconWrapClass:
        'bg-red-50/90 dark:bg-[#17243B] text-red-600 dark:text-[#F87171] border-red-200/80 dark:border-[#263650]'
    },
    {
      label: 'Suspicious Items',
      value: suspiciousCount,
      support:
        totalScans === 0
          ? 'No items flagged'
          : suspiciousCount === 0
          ? 'No items flagged'
          : `${Math.round((suspiciousCount / totalScans) * 100)}% of total scans`,
      icon: AlertTriangle,
      cardClass:
        'bg-linear-to-br from-white via-white to-amber-50/65 dark:bg-none dark:bg-[#111C32] border-slate-200/90 dark:border-[#263650] hover:border-amber-300/85 dark:hover:border-[#FB923C]/60',
      valueClass: 'text-amber-600 dark:text-[#FB923C]',
      iconWrapClass:
        'bg-amber-50/90 dark:bg-[#17243B] text-amber-600 dark:text-[#FB923C] border-amber-200/80 dark:border-[#263650]'
    },
    {
      label: 'Safe Results',
      value: safeCount,
      support:
        totalScans === 0
          ? 'Awaiting scan results'
          : safeCount === 0
          ? 'No safe scans yet'
          : `${Math.round((safeCount / totalScans) * 100)}% verified safe`,
      icon: CheckCircle2,
      cardClass:
        'bg-linear-to-br from-white via-white to-emerald-50/65 dark:bg-none dark:bg-[#111C32] border-slate-200/90 dark:border-[#263650] hover:border-emerald-300/85 dark:hover:border-[#34D399]/60',
      valueClass: 'text-emerald-600 dark:text-[#34D399]',
      iconWrapClass:
        'bg-emerald-50/90 dark:bg-[#17243B] text-emerald-600 dark:text-[#34D399] border-emerald-200/80 dark:border-[#263650]'
    }
  ];

  const handleCopyResult = () => {
    if (!selectedScan || !verdictMeta) return;
    const actions =
      Array.isArray(selectedScan.saferSteps) && selectedScan.saferSteps.length > 0
        ? selectedScan.saferSteps
        : [selectedScan.recommendation].filter(Boolean);
    const lines = [
      `ScamSense AI Security Analysis`,
      `Verdict: ${verdictMeta.label} (${selectedScan.score}/100)`,
      `Type: ${selectedScan.type}`,
      `Target: ${selectedScan.content}`,
      selectedScan.explanation ? `\nAssessment:\n${selectedScan.explanation}` : '',
      selectedScan.indicators?.length
        ? `\nThreat Signals:\n${selectedScan.indicators.map((i) => `- ${i}`).join('\n')}`
        : '',
      actions.length
        ? `\nRecommended Actions:\n${actions.map((a) => `- ${a}`).join('\n')}`
        : ''
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(lines);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const indicatorsList = Array.isArray(selectedScan?.indicators)
    ? selectedScan.indicators.filter(Boolean)
    : [];

  const actionsList =
    Array.isArray(selectedScan?.saferSteps) && selectedScan.saferSteps.length > 0
      ? selectedScan.saferSteps.filter(Boolean)
      : selectedScan?.recommendation
      ? [selectedScan.recommendation]
      : [];

  const gaugeCircumference = 2 * Math.PI * 36;
  const clampedScore = selectedScan
    ? Math.max(0, Math.min(100, Number(selectedScan.score) || 0))
    : 0;
  const gaugeOffset = gaugeCircumference - (gaugeCircumference * clampedScore) / 100;

  return (
    <div className="flex flex-col gap-2.5 xl:gap-3 2xl:gap-3.5 w-full lg:h-full min-w-0 min-h-0">
      {/* 1. COMPACT ENTERPRISE HERO BANNER */}
      <section
        aria-label="ScamSense AI Overview"
        className="w-full min-w-0 relative shrink-0 overflow-hidden rounded-2xl px-4 py-2.5 sm:px-5 sm:py-3 xl:px-6 xl:py-3 text-white shadow-[0_8px_24px_-8px_rgba(37,99,235,0.32)] border border-indigo-400/25"
        style={{
          background:
            'linear-gradient(112deg, #1D4ED8 0%, #2563EB 36%, #4F46E5 72%, #7C3AED 100%)'
        }}
      >
        {/* Subtle geometric mesh & ambient radial accents */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <pattern id="heroGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="white"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#heroGrid)" />
        </svg>
        <div className="absolute -top-16 right-8 w-56 h-56 rounded-full bg-white/10 blur-3xl pointer-events-none dark:hidden" />
        <div className="absolute -bottom-16 -left-10 w-48 h-48 rounded-full bg-purple-300/15 blur-2xl pointer-events-none dark:hidden" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-5">
          <div className="min-w-0 max-w-2xl space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md dark:backdrop-blur-none text-[10px] font-bold uppercase tracking-wider text-blue-50">
              <Sparkles className="w-3 h-3 text-blue-100 shrink-0" />
              <span>AI-Powered Fraud Detection</span>
            </div>

            <h1 className="text-base sm:text-lg lg:text-[20px] xl:text-[22px] font-extrabold tracking-tight text-white leading-tight">
              Think Before You Click. Let AI Check.
            </h1>

            <p className="text-[11px] sm:text-xs xl:text-[13px] text-blue-50/90 leading-snug max-w-2xl">
              Analyze suspicious links, messages, emails, and phone numbers with real-time AI threat intelligence and evidence-backed protection.
            </p>
          </div>

          {/* Right-aligned vector labels + refined shield icon */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 self-start md:self-center">
            <div className="hidden sm:flex items-center gap-1.5">
              {['URLs', 'SMS', 'Phone Numbers'].map((tag) => (
                <span
                  key={tag}
                  className="h-7 px-2.5 rounded-lg bg-white/14 hover:bg-white/22 border border-white/25 backdrop-blur-md dark:backdrop-blur-none text-[11px] font-semibold text-white inline-flex items-center justify-center whitespace-nowrap transition-colors duration-200 select-none"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="w-10 h-10 xl:w-11 xl:h-11 rounded-xl bg-white/16 border border-white/30 backdrop-blur-md dark:backdrop-blur-none shadow-inner flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 xl:w-5.5 xl:h-5.5 text-white drop-shadow-xs" />
            </div>
          </div>
        </div>
      </section>

      {/* 2. FOUR EQUAL-WIDTH KPI STATISTICS CARDS */}
      <section
        aria-label="Scan Statistics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 xl:gap-3.5 w-full min-w-0 shrink-0"
      >
        {kpiCards.map((card) => {
          const CardIcon = card.icon;
          return (
            <div
              key={card.label}
              className={`group rounded-2xl px-4 py-3 xl:px-4.5 xl:py-3.5 min-h-[82px] xl:min-h-[88px] border shadow-[0_1px_3px_rgba(15,23,42,0.04),0_4px_10px_-4px_rgba(15,23,42,0.04)] dark:shadow-none hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(15,23,42,0.12)] dark:hover:shadow-none transition-all duration-200 flex items-center justify-between gap-3 min-w-0 ${card.cardClass}`}
            >
              <div className="min-w-0 space-y-1">
                <div className="text-[10px] xl:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A1AEC3] truncate">
                  {card.label}
                </div>
                <div
                  className={`text-2xl xl:text-[28px] font-extrabold tracking-tight tabular-nums leading-none ${card.valueClass}`}
                >
                  {card.value}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-[#77869F] truncate leading-tight">
                  {card.support}
                </div>
              </div>

              <div
                className={`w-10 h-10 xl:w-11 xl:h-11 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs transition-transform duration-200 group-hover:scale-105 ${card.iconWrapClass}`}
              >
                <CardIcon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* 3. BALANCED TWO-COLUMN MAIN WORKSPACE (~56% LEFT / ~44% RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,56fr)_minmax(0,44fr)] gap-3 xl:gap-4 items-stretch flex-1 min-h-0 w-full">
        {/* LEFT COLUMN (~56%): SCAN WORKSPACE + THREAT INTELLIGENCE */}
        <div className="flex flex-col gap-3 xl:gap-3.5 min-w-0 min-h-0">
          {/* PRIMARY CENTERPIECE: CHECK BEFORE YOU TRUST SCAN WORKSPACE */}
          <section
            aria-label="Scan Workspace"
            className="bg-white dark:bg-[#111C32] rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-[#263650] shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:shadow-none flex flex-col justify-between gap-3.5 xl:gap-4 flex-1 min-h-0 relative overflow-hidden"
          >
            {/* Subtle top brand bar */}
            <div
              className="absolute top-0 left-0 right-0 h-[3px]"
              style={{
                background: 'linear-gradient(90deg, #3982F6 0%, #6554F5 100%)'
              }}
            />

            {/* Header */}
            <div className="flex items-start sm:items-center justify-between gap-3 pt-0.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base xl:text-[18px] font-extrabold text-slate-900 dark:text-[#F1F5FC] tracking-tight leading-tight">
                    Check Before You Trust
                  </h2>
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-[#17243B] text-[#2563EB] dark:text-[#3982F6] border border-blue-200/75 dark:border-[#263650]">
                    Multi-Vector AI
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#A1AEC3] mt-0.5 leading-snug">
                  Inspect suspicious URLs, SMS messages, emails, and phone numbers in seconds.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenWorkspace}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#3982F6] hover:text-[#1D4ED8] dark:hover:text-[#6554F5] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-blue-50/80 dark:hover:bg-[#17243B] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Segmented Scan Type Tabs with improved spacing */}
            <div
              role="tablist"
              aria-label="Scan Input Mode"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 rounded-xl bg-slate-100/90 dark:bg-[#080F1F] border border-slate-200/80 dark:border-[#263650]"
            >
              {SCAN_TABS.map(({ id, label, icon: TabIcon }) => {
                const isActive = scanType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setScanType(id);
                      if (scanError) setScanError('');
                    }}
                    className={`h-9 px-3 rounded-lg text-[11.5px] xl:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/50 ${
                      isActive
                        ? 'bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white shadow-sm shadow-indigo-600/25 dark:shadow-none'
                        : 'text-slate-600 dark:text-[#A1AEC3] hover:text-slate-900 dark:hover:text-[#F1F5FC] hover:bg-white/85 dark:hover:bg-[#17243B]'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Prominent Input Area & Balanced Analyze Action */}
            <div className="space-y-2.5">
              {scanType === 'Email' && (
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 dark:text-[#77869F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={emailSender}
                    onChange={(e) => setEmailSender(e.target.value)}
                    placeholder="Optional sender address (e.g. alerts@bank-security-verify.com)"
                    aria-label="Optional sender email"
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200/95 dark:border-[#263650] bg-slate-50/75 dark:bg-[#101B30] text-xs text-slate-900 dark:text-[#F1F5FC] placeholder-slate-400 dark:placeholder-[#77869F] focus:bg-white dark:focus:bg-[#101B30] focus:outline-none focus:ring-3 focus:ring-[#2563EB]/12 dark:focus:ring-[#6554F5]/25 focus:border-[#4F46E5] dark:focus:border-[#6554F5] transition-all duration-200"
                  />
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {scanType === 'Phone' && (
                  <select
                    value={phoneCountry}
                    onChange={(e) => setPhoneCountry(e.target.value)}
                    aria-label="Country dialing code"
                    className="h-11 xl:h-12 px-3 rounded-xl border border-slate-300/90 dark:border-[#263650] bg-white dark:bg-[#101B30] text-xs xl:text-[13px] font-semibold text-slate-800 dark:text-[#F1F5FC] shadow-2xs dark:shadow-none focus:outline-none focus:ring-4 focus:ring-[#2563EB]/12 dark:focus:ring-[#6554F5]/25 focus:border-[#4F46E5] dark:focus:border-[#6554F5] transition-all shrink-0 cursor-pointer"
                  >
                    <option value="+91">+91 (IN)</option>
                    <option value="+1">+1 (US)</option>
                    <option value="+44">+44 (UK)</option>
                    <option value="+61">+61 (AU)</option>
                    <option value="+971">+971 (AE)</option>
                    <option value="">Intl</option>
                  </select>
                )}

                <div className="relative flex-1 min-w-0 group">
                  <ActiveInputIcon className="w-4 h-4 text-slate-400 group-focus-within:text-[#4F46E5] dark:text-[#77869F] dark:group-focus-within:text-[#3982F6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors duration-200" />
                  <input
                    type={inputConfig.inputType}
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value);
                      if (scanError) setScanError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onRunScan();
                    }}
                    placeholder={inputConfig.placeholder}
                    aria-label={`Analyze ${scanType}`}
                    className="w-full h-11 xl:h-12 pl-10.5 pr-9 rounded-xl border border-slate-300/90 dark:border-[#263650] bg-white dark:bg-[#101B30] text-xs sm:text-[13.5px] xl:text-sm text-slate-900 dark:text-[#F1F5FC] placeholder-slate-400 dark:placeholder-[#77869F] shadow-[0_1px_2px_rgba(15,23,42,0.04),inset_0_1px_2px_rgba(15,23,42,0.02)] dark:shadow-none hover:border-indigo-300 dark:hover:border-[#3982F6]/60 focus:bg-white dark:focus:bg-[#101B30] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/12 focus:border-[#4F46E5] dark:focus:ring-[#6554F5]/25 dark:focus:border-[#6554F5] transition-all duration-200"
                  />
                  {inputValue && !isScanning && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputValue('');
                        if (scanError) setScanError('');
                      }}
                      aria-label="Clear input"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1E2D4A] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onRunScan()}
                  disabled={isScanning || !inputValue.trim()}
                  className="h-11 xl:h-12 px-5 sm:px-6 rounded-xl font-bold text-[13px] xl:text-sm text-white bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] hover:from-[#1D4ED8] hover:via-[#4338CA] hover:to-[#6D28D9] shadow-md shadow-indigo-600/20 hover:shadow-lg hover:shadow-indigo-600/30 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer shrink-0 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/50"
                >
                  {isScanning ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Analyzing...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      <span>Analyze</span>
                    </>
                  )}
                </button>
              </div>

              {/* Live scan progress indicator */}
              {isScanning && (
                <div className="space-y-1 pt-0.5 animate-tab-panel">
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#2563EB] dark:text-[#818CF8]">
                    <span>Inspecting target with ScamSense AI security engine...</span>
                    <span className="tabular-nums">In progress</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-blue-100 dark:bg-[#101B30] overflow-hidden">
                    <div className="h-full w-2/3 rounded-full bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] animate-pulse" />
                  </div>
                </div>
              )}

              {/* Validation / API Error Message */}
              {scanError && (
                <div
                  role="alert"
                  className="py-1.5 px-3 rounded-xl bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-[#FB7185]/40 text-red-700 dark:text-[#FB7185] text-[11px] font-semibold flex items-center gap-2 animate-tab-panel"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{scanError}</span>
                </div>
              )}
            </div>

            {/* Interactive Sample Input Chips (Consistently aligned) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#77869F] select-none mr-0.5">
                Try sample:
              </span>
              {SAMPLE_INPUTS.map((sample) => (
                <button
                  key={sample.value}
                  type="button"
                  disabled={isScanning}
                  onClick={() => {
                    setScanType(sample.type);
                    setInputValue(sample.value);
                    if (scanError) setScanError('');
                    onRunScan(sample.value, sample.type);
                  }}
                  className="group h-7.5 inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-[#17243B] hover:bg-blue-50/90 dark:hover:bg-[#1D2D4A] border border-slate-200/90 dark:border-[#263650] hover:border-blue-300 dark:hover:border-[#3982F6]/60 text-[11px] text-slate-700 dark:text-[#A1AEC3] dark:hover:text-[#F1F5FC] transition-all duration-150 cursor-pointer disabled:opacity-50"
                >
                  <span className="px-1.5 py-0.5 rounded bg-blue-100/85 dark:bg-[#101B30] text-[#2563EB] dark:text-[#3982F6] font-bold text-[9.5px] uppercase tracking-wide leading-none">
                    {sample.tag}
                  </span>
                  <span className="font-mono text-[11px] truncate max-w-[180px] sm:max-w-none leading-none">
                    {sample.label}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-[#2563EB] dark:group-hover:text-[#3982F6] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              ))}
            </div>

            {/* Detect, Explain, Protect Feature Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 xl:gap-3 pt-3 border-t border-slate-100 dark:border-[#263650]">
              <div className="p-2.5 xl:p-3 rounded-xl bg-blue-50/55 dark:bg-[#17243B] border border-blue-100/90 dark:border-[#263650] flex items-center gap-2.5 min-w-0">
                <div className="w-8.5 h-8.5 rounded-lg bg-linear-to-br from-[#2563EB] to-[#3B82F6] text-white flex items-center justify-center shrink-0 shadow-xs dark:shadow-none">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs xl:text-[13px] text-slate-900 dark:text-[#F1F5FC] leading-tight">
                    Detect
                  </div>
                  <div className="text-[10.5px] xl:text-[11px] text-slate-500 dark:text-[#A1AEC3] leading-snug truncate">
                    Spot scam & phishing signals
                  </div>
                </div>
              </div>

              <div className="p-2.5 xl:p-3 rounded-xl bg-purple-50/55 dark:bg-[#17243B] border border-purple-100/90 dark:border-[#263650] flex items-center gap-2.5 min-w-0">
                <div className="w-8.5 h-8.5 rounded-lg bg-linear-to-br from-[#6366F1] to-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-xs dark:shadow-none">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs xl:text-[13px] text-slate-900 dark:text-[#F1F5FC] leading-tight">
                    Explain
                  </div>
                  <div className="text-[10.5px] xl:text-[11px] text-slate-500 dark:text-[#A1AEC3] leading-snug truncate">
                    Evidence-backed risk clarity
                  </div>
                </div>
              </div>

              <div className="p-2.5 xl:p-3 rounded-xl bg-emerald-50/55 dark:bg-[#17243B] border border-emerald-100/90 dark:border-[#263650] flex items-center gap-2.5 min-w-0">
                <div className="w-8.5 h-8.5 rounded-lg bg-linear-to-br from-[#059669] to-[#10B981] text-white flex items-center justify-center shrink-0 shadow-xs dark:shadow-none">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs xl:text-[13px] text-slate-900 dark:text-[#F1F5FC] leading-tight">
                    Protect
                  </div>
                  <div className="text-[10.5px] xl:text-[11px] text-slate-500 dark:text-[#A1AEC3] leading-snug truncate">
                    Actionable safety guidance
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* THREAT INTELLIGENCE SECTION (Distinct section with consistent proportions) */}
          <section
            aria-label="Threat Intelligence Highlights"
            className="bg-linear-to-b from-white to-slate-50/60 dark:bg-none dark:bg-[#111C32] rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 dark:border-[#263650] shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)] dark:shadow-none space-y-3 shrink-0"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-[#17243B] border border-blue-200/70 dark:border-[#263650] text-[#2563EB] dark:text-[#3982F6] flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm xl:text-[15px] font-bold text-slate-900 dark:text-[#F1F5FC] leading-tight">
                    Threat Intelligence
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#A1AEC3] leading-tight mt-0.5 truncate">
                    Active scam campaigns and verified fraud advisories.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenThreatIntel(null)}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#3982F6] hover:text-[#1D4ED8] dark:hover:text-[#6554F5] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-blue-50/80 dark:hover:bg-[#17243B] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 xl:gap-3">
              {THREAT_PREVIEWS.map((item) => {
                const ThreatIcon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenThreatIntel(item.id)}
                    className={`group text-left p-3 xl:p-3.5 rounded-xl border shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col justify-between gap-2 min-w-0 ${item.cardBg}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border leading-tight ${item.badgeClass}`}
                      >
                        {item.category}
                      </span>
                      <span
                        className={`w-6.5 h-6.5 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${item.iconBg}`}
                      >
                        <ThreatIcon className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="font-bold text-[13px] xl:text-sm text-slate-900 dark:text-[#F1F5FC] leading-snug group-hover:text-[#2563EB] dark:group-hover:text-[#3982F6] transition-colors">
                        {item.title}
                      </div>
                      <p className="text-[11px] xl:text-[11.5px] text-slate-600 dark:text-[#A1AEC3] leading-snug line-clamp-2">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (~44%): REDESIGNED RISK ANALYSIS PANEL */}
        <section
          aria-label="Risk Analysis Panel"
          className="bg-white dark:bg-[#111C32] rounded-2xl p-3.5 sm:p-4 xl:p-5 border border-slate-200/90 dark:border-[#263650] shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] dark:shadow-none flex flex-col min-w-0 min-h-0 h-full overflow-hidden"
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-[#263650] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-linear-to-tr from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shrink-0 shadow-xs dark:shadow-none">
                <Shield className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm xl:text-[15px] font-bold text-slate-900 dark:text-[#F1F5FC] leading-tight truncate">
                  Risk Analysis
                </h3>
              </div>
            </div>

            {isScanning ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-blue-50 dark:bg-[#17243B] text-[#2563EB] dark:text-[#3982F6] border border-blue-200/80 dark:border-[#263650]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-[#3982F6] animate-ping" />
                <span>Scanning</span>
              </span>
            ) : selectedScan && verdictMeta ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#A1AEC3] bg-slate-100 dark:bg-[#17243B] px-2 py-0.5 rounded-md border border-slate-200/70 dark:border-[#263650]">
                  {selectedScan.type}
                </span>
                <button
                  type="button"
                  onClick={onClearSelectedScan}
                  title="Reset view"
                  aria-label="Reset risk analysis view"
                  className="p-1 rounded-md text-slate-400 dark:text-[#77869F] hover:text-slate-600 dark:hover:text-[#F1F5FC] hover:bg-slate-100 dark:hover:bg-[#17243B] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 dark:bg-[#0F2622] text-emerald-700 dark:text-[#34D399] border border-emerald-200/80 dark:border-[#065F46]/60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-[#34D399]" />
                <span>Engine Ready</span>
              </span>
            )}
          </div>

          {/* Panel Body */}
          {isScanning ? (
            /* SCANNING PROGRESS STATE */
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-4 gap-4 animate-tab-panel">
              <div className="relative w-20 h-20 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-2 border-blue-500/30 animate-radar-soft" />
                <div className="w-16 h-16 rounded-2xl bg-linear-to-br from-blue-50 to-purple-50 dark:bg-none dark:bg-[#17243B] border border-indigo-200/80 dark:border-[#263650] flex items-center justify-center shadow-sm dark:shadow-none">
                  <ShieldCheck className="w-8 h-8 text-[#4F46E5] dark:text-[#6554F5] animate-pulse" />
                </div>
              </div>
              <div className="space-y-1 max-w-xs">
                <h4 className="text-sm xl:text-base font-bold text-slate-900 dark:text-[#F1F5FC]">
                  Running Security Assessment
                </h4>
                <p className="text-xs text-slate-500 dark:text-[#A1AEC3] leading-relaxed">
                  Checking domain reputation, heuristic threat signals, and AI risk patterns...
                </p>
              </div>
              <div className="w-full max-w-xs space-y-2 text-left">
                {[
                  'Parsing target structure & metadata',
                  'Evaluating phishing & fraud signals',
                  'Generating evidence & safety actions'
                ].map((stepText, idx) => (
                  <div
                    key={stepText}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#17243B] border border-slate-200/70 dark:border-[#263650] text-xs text-slate-700 dark:text-[#F1F5FC]"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        idx === 0
                          ? 'bg-[#2563EB]'
                          : idx === 1
                          ? 'bg-[#6366F1] animate-pulse'
                          : 'bg-[#7C3AED] animate-pulse'
                      }`}
                    />
                    <span>{stepText}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : selectedScan && verdictMeta ? (
            /* AFTER SCANNING: REAL BACKEND / ENGINE RESULTS */
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 xl:gap-3 pt-2.5 overflow-y-auto dashboard-scroll pr-0.5 animate-tab-panel">
              <div className="space-y-2.5 xl:space-y-3">
                {/* Score Gauge + Verdict Header */}
                <div
                  className={`p-3 rounded-xl border flex items-center gap-3.5 ${verdictMeta.bannerBg}`}
                >
                  <div className="relative w-[76px] h-[76px] flex items-center justify-center shrink-0">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
                      <circle
                        cx="44"
                        cy="44"
                        r="36"
                        stroke="currentColor"
                        className="text-slate-200/90 dark:text-[#263650]"
                        strokeWidth="7"
                        fill="none"
                      />
                      <circle
                        cx="44"
                        cy="44"
                        r="36"
                        stroke={verdictMeta.strokeColor}
                        strokeWidth="7"
                        strokeDasharray={gaugeCircumference}
                        strokeDashoffset={gaugeOffset}
                        strokeLinecap="round"
                        fill="none"
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span
                        className={`text-xl font-black leading-none tabular-nums ${verdictMeta.scoreTextClass}`}
                      >
                        {clampedScore}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-400 dark:text-[#77869F] mt-0.5">
                        / 100
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${verdictMeta.pillClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${verdictMeta.dotClass}`} />
                        <span>{verdictMeta.label}</span>
                      </span>
                      {selectedScan.timestamp && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-400 dark:text-[#77869F] shrink-0">
                          <Clock className="w-3 h-3" />
                          <span>{selectedScan.timestamp}</span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-[#F1F5FC] leading-tight">
                      {verdictMeta.subtitle}
                    </div>

                    {/* Visual Risk Spectrum Bar */}
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-[#101B30] overflow-hidden relative">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${Math.max(6, clampedScore)}%`,
                            backgroundColor: verdictMeta.strokeColor
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[9px] font-semibold text-slate-400 dark:text-[#77869F]">
                        <span>Safe (0–34)</span>
                        <span>Suspicious (35–69)</span>
                        <span>Dangerous (70+)</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Inspected Target */}
                <div
                  title={selectedScan.content}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#17243B] border border-slate-200/80 dark:border-[#263650] flex items-center gap-2 min-w-0"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#77869F] shrink-0">
                    Target
                  </span>
                  <span className="text-[11.5px] font-mono text-slate-700 dark:text-[#F1F5FC] truncate">
                    {selectedScan.content}
                  </span>
                </div>

                {/* Evidence-Based Explanation */}
                {(selectedScan.explanation || selectedScan.summary) && (
                  <div className="p-2.5 xl:p-3 rounded-xl bg-slate-50/75 dark:bg-[#17243B] border border-slate-200/75 dark:border-[#263650] space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A1AEC3] flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-[#4F46E5] dark:text-[#6554F5]" />
                      <span>AI Evidence Summary</span>
                    </div>
                    <p className="text-[11.5px] xl:text-xs text-slate-700 dark:text-[#A1AEC3] leading-relaxed">
                      {selectedScan.explanation || selectedScan.summary}
                    </p>
                  </div>
                )}

                {/* Detected Threat Signals */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A1AEC3] flex items-center justify-between">
                    <span>Detected Threat Signals</span>
                    <span className="text-[10px] font-semibold text-slate-400 dark:text-[#77869F]">
                      {indicatorsList.length} {indicatorsList.length === 1 ? 'signal' : 'signals'}
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {(indicatorsList.length > 0
                      ? indicatorsList.slice(0, 4)
                      : ['Analysis completed by security engine.']
                    ).map((ind, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-[11.5px] text-slate-700 dark:text-[#F1F5FC] bg-slate-50/70 dark:bg-[#17243B] border border-slate-200/60 dark:border-[#263650] px-2.5 py-1.5 rounded-lg leading-snug"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${verdictMeta.dotClass}`}
                        />
                        <span>{ind}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Recommended Security Actions */}
                {actionsList.length > 0 && (
                  <div className="p-2.5 xl:p-3 rounded-xl bg-blue-50/60 dark:bg-[#17243B] border border-blue-200/75 dark:border-[#263650] space-y-1.5">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#1E40AF] dark:text-[#3982F6] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Recommended Security Actions</span>
                    </div>
                    <ul className="space-y-1">
                      {actionsList.slice(0, 3).map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-[11.5px] text-slate-700 dark:text-[#A1AEC3] leading-snug"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399] shrink-0 mt-0.5" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#263650] shrink-0">
                <button
                  type="button"
                  onClick={handleCopyResult}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-[#A1AEC3] hover:text-slate-900 dark:hover:text-[#F1F5FC] hover:bg-slate-100 dark:hover:bg-[#17243B] transition-colors cursor-pointer"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Report</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#2563EB] dark:text-[#3982F6] hover:bg-blue-50 dark:hover:bg-[#17243B] transition-colors cursor-pointer"
                >
                  <span>View Scan History</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          ) : (
            /* BEFORE SCANNING: SOPHISTICATED COMPACT WAITING STATE */
            <div className="flex-1 min-h-0 flex flex-col justify-center gap-4 pt-3">
              {/* Sophisticated Shield Illustration + Heading */}
              <div className="flex flex-col items-center text-center gap-2.5 px-2">
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <div className="absolute inset-1 rounded-full bg-linear-to-br from-blue-500/12 via-indigo-500/10 to-purple-500/15 blur-md pointer-events-none dark:hidden" />
                  <svg
                    viewBox="0 0 112 112"
                    className="w-full h-full relative z-10"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="shieldCoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#2563EB" />
                        <stop offset="52%" stopColor="#4F46E5" />
                        <stop offset="100%" stopColor="#7C3AED" />
                      </linearGradient>
                      <linearGradient id="shieldHighlightGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="shieldRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#2563EB" stopOpacity="0.16" />
                        <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.18" />
                      </linearGradient>
                    </defs>
                    {/* Outer subtle aura ring */}
                    <circle
                      cx="56"
                      cy="56"
                      r="50"
                      fill="url(#shieldRingGrad)"
                      stroke="#6366F1"
                      strokeOpacity="0.24"
                      strokeWidth="1"
                    />
                    {/* Telemetry dashed orbit */}
                    <circle
                      cx="56"
                      cy="56"
                      r="40"
                      fill="none"
                      stroke="#4F46E5"
                      strokeOpacity="0.28"
                      strokeWidth="1.25"
                      strokeDasharray="3 4"
                    />
                    {/* Corner node markers */}
                    <circle cx="56" cy="16" r="2.2" fill="#3B82F6" fillOpacity="0.65" />
                    <circle cx="96" cy="56" r="2.2" fill="#7C3AED" fillOpacity="0.65" />
                    <circle cx="56" cy="96" r="2.2" fill="#4F46E5" fillOpacity="0.65" />
                    <circle cx="16" cy="56" r="2.2" fill="#3B82F6" fillOpacity="0.65" />
                    {/* Core shield */}
                    <path
                      d="M56 23 L80 33.5 V53 C80 69.5 69.5 82.5 56 87.5 C42.5 82.5 32 69.5 32 53 V33.5 L56 23 Z"
                      fill="url(#shieldCoreGrad)"
                    />
                    {/* Subtle specular top bevel */}
                    <path
                      d="M56 25.5 L77.5 35 V52.5 C77.5 56 76.8 59.4 75.5 62.5 C68 52 44 52 36.5 62.5 C35.2 59.4 34.5 56 34.5 52.5 V35 L56 25.5 Z"
                      fill="url(#shieldHighlightGrad)"
                    />
                    {/* Verified checkmark */}
                    <path
                      d="M48 56.5 L53.5 62 L64.5 50.5"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="space-y-1 max-w-sm">
                  <h4 className="text-base xl:text-lg font-extrabold text-slate-900 dark:text-[#F1F5FC] tracking-tight">
                    Your Security Analysis
                  </h4>
                  <p className="text-xs xl:text-[13px] text-slate-500 dark:text-[#A1AEC3] leading-relaxed">
                    Your AI-powered security assessment will appear here.
                  </p>
                </div>
              </div>

              {/* Three Compact Informational Elements with Blue/Purple Accents */}
              <div className="space-y-2">
                {[
                  {
                    title: 'Risk Score',
                    desc: 'Real-time 0–100 threat score with Safe, Suspicious, or Dangerous verdict.',
                    icon: Gauge,
                    cardAccent:
                      'bg-linear-to-r from-blue-50/75 via-slate-50/80 to-white dark:bg-none dark:bg-[#17243B] border-blue-200/75 dark:border-[#263650]',
                    iconClass:
                      'bg-blue-100/80 dark:bg-[#111C32] text-[#2563EB] dark:text-[#3982F6] border-blue-200/80 dark:border-[#263650]'
                  },
                  {
                    title: 'Threat Signals',
                    desc: 'Evidence-backed indicators across URLs, urgency cues, and impersonation.',
                    icon: Activity,
                    cardAccent:
                      'bg-linear-to-r from-purple-50/75 via-slate-50/80 to-white dark:bg-none dark:bg-[#17243B] border-purple-200/75 dark:border-[#263650]',
                    iconClass:
                      'bg-purple-100/80 dark:bg-[#111C32] text-[#7C3AED] dark:text-[#6554F5] border-purple-200/80 dark:border-[#263650]'
                  },
                  {
                    title: 'Security Recommendations',
                    desc: 'Clear, prioritized protective steps tailored to the analyzed content.',
                    icon: ListChecks,
                    cardAccent:
                      'bg-linear-to-r from-indigo-50/75 via-slate-50/80 to-white dark:bg-none dark:bg-[#17243B] border-indigo-200/75 dark:border-[#263650]',
                    iconClass:
                      'bg-indigo-100/80 dark:bg-[#111C32] text-[#4F46E5] dark:text-[#3982F6] border-indigo-200/80 dark:border-[#263650]'
                  }
                ].map((ind) => {
                  const IndIcon = ind.icon;
                  return (
                    <div
                      key={ind.title}
                      className={`p-2.5 xl:p-3 rounded-xl border flex items-start gap-3 transition-colors ${ind.cardAccent}`}
                    >
                      <div
                        className={`w-8.5 h-8.5 rounded-lg border flex items-center justify-center shrink-0 ${ind.iconClass}`}
                      >
                        <IndIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-[#F1F5FC] leading-tight">
                          {ind.title}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#A1AEC3] leading-snug mt-0.5">
                          {ind.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Subtle Standby Footer */}
              <div className="px-3.5 py-2.5 rounded-xl bg-linear-to-r from-blue-50/85 via-indigo-50/70 to-purple-50/85 dark:bg-none dark:bg-[#17243B] border border-indigo-200/65 dark:border-[#263650] flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-600 dark:text-[#A1AEC3] truncate">
                  Submit a URL, message, email, or phone number on the left.
                </span>
                <span className="font-semibold text-[#4F46E5] dark:text-[#3982F6] shrink-0">
                  Awaiting input
                </span>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

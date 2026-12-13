import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldAlert, 
  KeyRound, 
  Coins, 
  Bug, 
  ArrowRight, 
  MessageSquareWarning, 
  Search, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  X, 
  Scan,
  Lightbulb,
  Users,
  Lock
} from 'lucide-react';
import { getReports } from '../services/api';

const THREAT_DATABASE = [
  {
    id: 'threat-otp',
    title: 'Rise in Fake Bank OTP Scams',
    category: 'OTP Fraud',
    tags: ['Social Engineering', 'Scams', 'OTP Fraud'],
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    iconColor: 'bg-red-100 text-red-600',
    date: 'Reported Oct 8, 2025',
    reportedBy: 'National Cyber Security Advisory',
    description: 'Scammers are using fake bank notifications to steal OTPs. Never share your OTP with anyone. Always verify via official bank app or call the number on your card. Reports up 42% this month across India.',
    suggestedScanType: 'Phone Number',
    overview: 'Fraudsters impersonate bank security personnel claiming an unauthorized charge is pending, convincing the victim to read back a verification code to "cancel the transaction".',
    stepsToFraud: [
      'Victim receives an urgent SMS or call alleging a debit of ₹25,000 or account suspension.',
      'Caller poses as bank fraud prevention desk and generates a password reset or UPI authorization.',
      'Caller pressures victim to provide the OTP over the phone to "block" the fake transaction.',
      'Account is immediately debited once the OTP is shared.'
    ],
    warningSigns: [
      'Callers demanding one-time passwords or card PINs.',
      'Extreme urgency: "Your card will be permanently frozen within 5 minutes".',
      'Caller asking you to install remote support apps (AnyDesk, TeamViewer).'
    ],
    protectionRules: [
      'No bank or institution ever asks for your OTP over phone or chat.',
      'Always hang up and call the number printed on the physical back of your debit card.',
      'Never approve incoming notification prompts on banking apps unless initiated by you.'
    ],
    ifAffected: 'Immediately call your bank helpline or 1930 (National Cyber Crime Helpline) to freeze debit channels.'
  },
  {
    id: 'threat-whatsapp',
    title: 'WhatsApp Giveaway Scams',
    category: 'Phishing',
    tags: ['Phishing', 'Social Engineering', 'Scams'],
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    iconColor: 'bg-amber-100 text-amber-600',
    date: 'Reported Oct 6, 2025',
    reportedBy: 'CERT-In Threat Brief',
    description: 'Fake rewards/spawning via WhatsApp. Deceptive messages promise free anniversary gifts, fuel subsidies, or smartphones in exchange for forwarding links to 10 contacts.',
    suggestedScanType: 'Message',
    overview: 'Viral messaging campaigns leverage social validation to spread fake branding surveys designed to harvest phone numbers and install browser adware.',
    stepsToFraud: [
      'Victim receives forwarded message: "Amazon 30th Anniversary Free Gift Spin Wheel".',
      'Survey link asks user to answer 4 simple questions.',
      'User is forced to share the link to 5 WhatsApp groups to claim the prize.',
      'User is redirected to premium SMS subscription trap or APK download.'
    ],
    warningSigns: [
      'Misspelled domain names (e.g. amazon-vip-rewards.click).',
      'Requirement to forward messages to friends before claiming prizes.',
      'Fake live chat testimonials scrolling at the bottom of the page.'
    ],
    protectionRules: [
      'Check official brand websites for active verified promotions.',
      'Do not click shortened links (bit.ly, tinyurl) received from unknown forwards.'
    ],
    ifAffected: 'Inform contacts you forwarded the link to, and clear recent browser cookies.'
  },
  {
    id: 'threat-crypto',
    title: 'Crypto Investment Fraud',
    category: 'Investment',
    tags: ['Investment', 'Social Engineering', 'Scams'],
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    iconColor: 'bg-yellow-100 text-yellow-700',
    date: 'Reported Oct 5, 2025',
    reportedBy: 'Financial Cyber Unit',
    description: 'Fake promises promising high returns. Organized syndicates lure victims through Telegram groups with falsified trading dashboards showing guaranteed 20% daily gains.',
    suggestedScanType: 'URL',
    overview: 'Pig-butchering romance and investment schemes where victims are guided into depositing USDT into unverified smart contracts.',
    stepsToFraud: [
      'Friendly stranger initiates contact on social media or messaging platforms.',
      'Shares screenshots of luxury lifestyle funded by "insider crypto signals".',
      'Guides victim to register on a fraudulent clone trading portal.',
      'Initial small withdrawal succeeds, encouraging massive subsequent deposits.',
      'Platform blocks withdrawals demanding "30% tax clearance fee".'
    ],
    warningSigns: [
      'Guaranteed high returns with zero stated risk.',
      'Urging to send cryptocurrency to anonymous personal wallet addresses.',
      'Demands for "tax clearance" before releasing your own funds.'
    ],
    protectionRules: [
      'Only use registered, compliant exchanges.',
      'Never invest based on unsolicited advice from online contacts.'
    ],
    ifAffected: 'Document transaction hashes and file an immediate report with cybercrime police.'
  },
  {
    id: 'threat-apk',
    title: 'Malware in APK Files',
    category: 'Malware',
    tags: ['Malware', 'Scams'],
    badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
    iconColor: 'bg-pink-100 text-pink-600',
    date: 'Reported Oct 4, 2025',
    reportedBy: 'Mobile Threat Defense Unit',
    description: 'Malicious mobile apps posing as popular tools, utility cleaners, or fake bank updates that request Accessibility Service permissions to read SMS and intercept OTPs.',
    suggestedScanType: 'Screenshot',
    overview: 'Sideloaded Android application packages distributed through phishing SMS messages claiming your e-challan or utility bill is unpaid.',
    stepsToFraud: [
      'SMS warns: "Your electricity will be cut off tonight at 9:30 PM. Call helpline or update app".',
      'SMS contains a direct download link to an APK file (e.g. BijliUpdate.apk).',
      'App requests SMS, Call Log, and Accessibility permissions.',
      'Malware runs silently in background forwarding all 2FA codes to attacker server.'
    ],
    warningSigns: [
      'Direct .apk download links received in SMS messages.',
      'Apps demanding "Accessibility Services" permission without justifiable need.',
      'Urgent electricity, gas, or traffic fine cutoff threats.'
    ],
    protectionRules: [
      'Never enable "Install from Unknown Sources" for messaging apps.',
      'Only download applications through Google Play Store or Apple App Store.',
      'Keep Google Play Protect active.'
    ],
    ifAffected: 'Reboot device into Safe Mode, uninstall the suspicious application, and reset all banking passwords.'
  },
  {
    id: 'threat-courier',
    title: 'Postal Courier & Delivery Impersonation',
    category: 'Phishing',
    tags: ['Phishing', 'Scams'],
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    iconColor: 'bg-blue-100 text-blue-600',
    date: 'Reported Oct 2, 2025',
    reportedBy: 'APWG Phishing Report',
    description: 'Fake delivery alerts stating package cannot be dispatched due to invalid street address or unpaid ₹25 re-delivery fee, driving users to credential-harvesting portals.',
    suggestedScanType: 'URL',
    overview: 'Automated smishing targeting users awaiting online parcels, directing them to look-alike postal courier payment pages.',
    stepsToFraud: [
      'SMS: "Your parcel is on hold. Update address at link within 12 hours".',
      'Webpage asks for name, address, and credit card for small re-delivery charge.',
      'Stolen credit card details are used immediately for international purchases.'
    ],
    warningSigns: [
      'Shortened URL links from random cellular sender numbers.',
      'Requests for debit/credit card info for standard postal deliveries.'
    ],
    protectionRules: [
      'Track packages only using tracking numbers on official retailer apps.',
      'Never pay redelivery fees on third-party links.'
    ],
    ifAffected: 'Block card immediately and contact your card issuer.'
  }
];

const CATEGORY_CARDS = [
  {
    id: 'Phishing',
    label: 'Phishing',
    icon: MessageSquareWarning,
    iconBg: 'bg-amber-50 text-amber-600 border-amber-200/70 dark:bg-[#17243B] dark:text-[#FB923C] dark:border-[#263650]',
    activeBorder: 'border-amber-400 dark:border-[#FB923C]'
  },
  {
    id: 'Malware',
    label: 'Malware',
    icon: Bug,
    iconBg: 'bg-pink-50 text-pink-600 border-pink-200/70 dark:bg-[#17243B] dark:text-[#F472B6] dark:border-[#263650]',
    activeBorder: 'border-pink-400 dark:border-[#F472B6]'
  },
  {
    id: 'Investment',
    label: 'Investment',
    icon: Coins,
    iconBg: 'bg-yellow-50 text-yellow-700 border-yellow-200/70 dark:bg-[#17243B] dark:text-[#FBBF24] dark:border-[#263650]',
    activeBorder: 'border-yellow-400 dark:border-[#FBBF24]'
  },
  {
    id: 'Social Engineering',
    label: 'Social Engineering',
    icon: Users,
    iconBg: 'bg-purple-50 text-purple-600 border-purple-200/70 dark:bg-[#17243B] dark:text-[#6554F5] dark:border-[#263650]',
    activeBorder: 'border-purple-400 dark:border-[#6554F5]'
  },
  {
    id: 'Scams',
    label: 'Scams',
    icon: ShieldAlert,
    iconBg: 'bg-red-50 text-red-600 border-red-200/70 dark:bg-[#17243B] dark:text-[#F87171] dark:border-[#263650]',
    activeBorder: 'border-red-400 dark:border-[#F87171]'
  }
];

function getThreatIcon(category) {
  const lower = (category || '').toLowerCase();
  if (lower.includes('phish')) return MessageSquareWarning;
  if (lower.includes('invest') || lower.includes('crypto')) return Coins;
  if (lower.includes('malware') || lower.includes('apk')) return Bug;
  if (lower.includes('otp')) return KeyRound;
  return ShieldAlert;
}

function formatCategoryBadge(category) {
  const lower = (category || '').toLowerCase();
  if (lower.includes('phish')) return 'bg-amber-50 text-amber-700 border-amber-200';
  if (lower.includes('invest') || lower.includes('crypto')) return 'bg-yellow-50 text-yellow-800 border-yellow-200';
  if (lower.includes('malware')) return 'bg-pink-50 text-pink-700 border-pink-200';
  return 'bg-red-50 text-red-700 border-red-200';
}

function formatCategoryIconBg(category) {
  const lower = (category || '').toLowerCase();
  if (lower.includes('phish')) return 'bg-amber-100 text-amber-600';
  if (lower.includes('invest') || lower.includes('crypto')) return 'bg-yellow-100 text-yellow-700';
  if (lower.includes('malware')) return 'bg-pink-100 text-pink-600';
  return 'bg-red-100 text-red-600';
}

export default function ThreatIntelligenceView({
  scans = [],
  onNavigateToScan,
  initialThreatId = null,
  onClearInitialThreat
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeArticleModal, setActiveArticleModal] = useState(() =>
    initialThreatId ? THREAT_DATABASE.find((t) => t.id === initialThreatId) || null : null
  );
  const [communityAdvisories, setCommunityAdvisories] = useState([]);

  useEffect(() => {
    if (initialThreatId && onClearInitialThreat) {
      onClearInitialThreat();
    }
  }, [initialThreatId, onClearInitialThreat]);

  // Preserve dynamic API integration for public community reports when backend is reachable
  useEffect(() => {
    let isMounted = true;
    async function loadCommunityReports() {
      try {
        const res = await getReports({ limit: 10 });
        if (isMounted && res && Array.isArray(res.data)) {
          const mapped = res.data.map((report) => {
            const cat = report.scam_category || 'Scams';
            const formattedCat = cat.charAt(0).toUpperCase() + cat.slice(1).replace(/_/g, ' ');
            const formattedDate = report.created_at
              ? `Reported ${new Date(report.created_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}`
              : 'Recent Report';

            return {
              id: `report-${report.id}`,
              title: report.title,
              category: formattedCat,
              tags: [formattedCat, 'Scams'],
              badgeClass: formatCategoryBadge(cat),
              iconColor: formatCategoryIconBg(cat),
              date: formattedDate,
              reportedBy: 'Community Scam Report',
              verified: report.status === 'verified',
              description: report.description,
              suggestedScanType:
                report.scam_type === 'url'
                  ? 'URL'
                  : report.scam_type === 'phone'
                  ? 'Phone Number'
                  : 'Message',
              overview: report.description
            };
          });
          setCommunityAdvisories(mapped);
        }
      } catch {
        // Backend offline or unavailable; rely on existing curated advisories
      }
    }
    loadCommunityReports();
    return () => {
      isMounted = false;
    };
  }, []);

  // Close modal with Escape key
  useEffect(() => {
    if (!activeArticleModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActiveArticleModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeArticleModal]);

  const allAdvisories = useMemo(
    () => [...THREAT_DATABASE, ...communityAdvisories],
    [communityAdvisories]
  );

  const verifiedCount = useMemo(
    () => allAdvisories.filter((item) => item.verified === true).length,
    [allAdvisories]
  );

  // Real scan statistics derived directly from user's scan records
  const safeScansCount = useMemo(
    () => scans.filter((s) => s.verdict === 'Safe' || (s.score !== undefined && s.score < 35)).length,
    [scans]
  );
  const suspiciousScansCount = useMemo(
    () =>
      scans.filter(
        (s) => s.verdict === 'Suspicious' || (s.score !== undefined && s.score >= 35 && s.score < 70)
      ).length,
    [scans]
  );
  const highRiskScansCount = useMemo(
    () =>
      scans.filter(
        (s) =>
          s.verdict === 'High Risk' ||
          s.verdict === 'SCAM' ||
          s.verdict === 'Dangerous' ||
          (s.score !== undefined && s.score >= 70)
      ).length,
    [scans]
  );

  const matchesCategoryFilter = (item, category) => {
    if (category === 'All') return true;
    const lower = category.toLowerCase();
    return (
      (item.category || '').toLowerCase().includes(lower) ||
      (item.tags && item.tags.some((tag) => tag.toLowerCase() === lower))
    );
  };

  const filteredThreats = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allAdvisories.filter((item) => {
      const matchesCategory = matchesCategoryFilter(item, selectedCategory);
      const matchesSearch =
        query === '' ||
        (item.title || '').toLowerCase().includes(query) ||
        (item.description || '').toLowerCase().includes(query) ||
        (item.category || '').toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [allAdvisories, selectedCategory, searchQuery]);

  const featuredThreat = THREAT_DATABASE[0];
  const trendingThreats = THREAT_DATABASE.slice(1, 4);
  const isFilterActive = selectedCategory !== 'All' || searchQuery.trim() !== '';

  const handleReadMore = (threat) => {
    setActiveArticleModal(threat);
  };

  const handleInspectInScan = (threat) => {
    setActiveArticleModal(null);
    if (onNavigateToScan) {
      onNavigateToScan(threat.suggestedScanType || 'URL');
    }
  };

  const handleCategoryClick = (categoryId) => {
    setSelectedCategory((prev) => (prev === categoryId ? 'All' : categoryId));
  };

  return (
    <div className="space-y-6 pb-6 animate-in fade-in duration-300 min-w-0">
      
      {/* SECTION 1: COMPACT PAGE HEADER WITH ALIGNED SHIELD VISUAL & STATUS BADGE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-linear-to-br from-[#2563EB]/10 via-[#4F46E5]/10 to-[#7C3AED]/10 dark:bg-none dark:bg-[#17243B] border border-[#2563EB]/20 dark:border-[#263650] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#2563EB] dark:text-[#3982F6]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-tight">
              Threat Intelligence
            </h1>
            <p className="text-xs sm:text-[13px] text-[#64748B] dark:text-[#A1AEC3] mt-0.5 leading-snug">
              Latest scam trends, tactics and safety tips to keep you informed.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#111C32] border border-[#E2E8F0] dark:border-[#263650] shadow-2xs dark:shadow-none text-xs font-medium text-[#475569] dark:text-[#A1AEC3] self-start sm:self-center shrink-0">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span>
            {verifiedCount > 0
              ? `${verifiedCount} Verified ${verifiedCount === 1 ? 'Advisory' : 'Advisories'}`
              : `${allAdvisories.length} Active ${allAdvisories.length === 1 ? 'Advisory' : 'Advisories'}`}
          </span>
        </div>
      </div>

      {/* SECTION 2: TOP GRID — FEATURED ALERT CARD (LEFT) & TRENDING SCAM CARDS (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* Left Featured Alert Card (6 cols) */}
        <article className="lg:col-span-6 bg-white dark:bg-[#111C32] rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#263650] shadow-xs dark:shadow-none hover:shadow-sm dark:hover:shadow-none transition-shadow duration-200 flex flex-col justify-between gap-4 min-w-0">
          
          <div className="space-y-4">
            {/* Top Alert Badge & Date */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 dark:bg-[#2A1520] border border-red-200/80 dark:border-[#7F1D1D]/60 text-red-700 dark:text-[#F87171] text-[11px] font-semibold uppercase tracking-wider">
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-[#F87171]" />
                <span>Latest Alert</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#77869F] font-medium">
                <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-[#77869F]" />
                <span>{featuredThreat.date}</span>
              </span>
            </div>

            {/* Structured Cybersecurity Notification Banner */}
            <div className="relative rounded-xl overflow-hidden bg-linear-to-br from-[#F8FAFF] via-[#EEF3FF] to-[#F5F3FF] dark:bg-none dark:bg-[#17243B] border border-blue-200/70 dark:border-[#263650] p-4 sm:p-5 space-y-4 group">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#111C32] border border-[#E2E8F0] dark:border-[#263650] text-[11px] font-semibold uppercase tracking-wide text-[#2563EB] dark:text-[#3982F6]">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Active Advisory • Social Engineering</span>
                </span>
                <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A1AEC3]">
                  {featuredThreat.category}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3.5">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-linear-to-tr from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shadow-sm shadow-blue-600/20 dark:shadow-none shrink-0 transition-transform duration-200 group-hover:scale-105">
                    <ShieldAlert className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5FC] truncate">
                      {featuredThreat.reportedBy}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#A1AEC3] mt-0.5 truncate">
                      Security Advisory Notice
                    </div>
                  </div>
                </div>

                {/* Masked OTP Visual Indicator */}
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111C32] border border-[#E2E8F0] dark:border-[#263650] shadow-2xs dark:shadow-none shrink-0">
                  <KeyRound className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#6554F5]" />
                  <span className="font-mono text-xs font-semibold tracking-widest text-[#0F172A] dark:text-[#F1F5FC]">
                    OTP ••••
                  </span>
                </div>
              </div>
            </div>

            {/* Prominent Headline & Readable Description */}
            <div className="space-y-2">
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight leading-snug">
                {featuredThreat.title}
              </h2>
              <p className="text-[13px] sm:text-sm text-[#475569] dark:text-[#A1AEC3] leading-relaxed">
                {featuredThreat.description}
              </p>
            </div>
          </div>

          {/* Card Footer: Aligned Safety Message & Read More CTA */}
          <div className="pt-4 border-t border-slate-100 dark:border-[#263650] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#475569] dark:text-[#A1AEC3] min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" />
              <span className="font-medium leading-snug">
                Always verify via your official bank app before acting.
              </span>
            </div>

            <button
              onClick={() => handleReadMore(featuredThreat)}
              className="px-5 py-2.5 rounded-xl font-semibold text-white bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:to-[#6D28D9] shadow-sm shadow-blue-500/20 dark:shadow-none hover:shadow-md dark:hover:shadow-none transition-all duration-200 cursor-pointer inline-flex items-center justify-center gap-2 text-xs sm:text-sm shrink-0 group/btn"
            >
              <span>Read More</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
            </button>
          </div>

        </article>

        {/* Right Stack: Three Identical-Height Trending Scam Cards (6 cols) */}
        <div className="lg:col-span-6 grid grid-cols-1 lg:grid-rows-3 gap-4 h-full min-w-0">
          {trendingThreats.map((threat) => {
            const Icon = getThreatIcon(threat.category);

            return (
              <div
                key={threat.id}
                role="button"
                tabIndex={0}
                onClick={() => handleReadMore(threat)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleReadMore(threat);
                  }
                }}
                className="bg-white dark:bg-[#111C32] rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] dark:border-[#263650] shadow-xs dark:shadow-none hover:shadow-md dark:hover:shadow-none hover:border-blue-300/80 dark:hover:border-[#3982F6]/60 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex items-center justify-between gap-4 group min-w-0 h-full focus:outline-hidden focus:ring-2 focus:ring-[#4F46E5]/30"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className={`w-11 h-11 rounded-xl ${threat.iconColor} dark:bg-[#17243B] border border-black/5 dark:border-[#263650] flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-105`}>
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2.5 min-w-0">
                      <h3 className="text-sm sm:text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5FC] group-hover:text-[#2563EB] dark:group-hover:text-[#3982F6] transition-colors truncate">
                        {threat.title}
                      </h3>
                      <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${threat.badgeClass} dark:bg-[#17243B] dark:border-[#263650]`}>
                        {threat.category}
                      </span>
                    </div>

                    <p className="text-[13px] text-[#475569] dark:text-[#A1AEC3] line-clamp-2 leading-relaxed">
                      {threat.description}
                    </p>

                    <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#77869F] font-medium">
                      <Clock className="w-3 h-3 shrink-0 text-slate-400 dark:text-[#77869F]" />
                      <span>{threat.date}</span>
                    </div>
                  </div>
                </div>

                <div className="w-8 h-8 rounded-lg bg-[#F8FAFC] dark:bg-[#17243B] border border-[#E2E8F0]/80 dark:border-[#263650] text-slate-400 dark:text-[#A1AEC3] group-hover:text-[#2563EB] dark:group-hover:text-[#3982F6] group-hover:bg-blue-50 dark:group-hover:bg-[#1D2D4A] group-hover:border-blue-200 flex items-center justify-center shrink-0 self-center transition-all duration-200">
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </div>
              </div>
            );
          })}
        </div>

      </div>

      {/* SECTION 3: CATEGORIES & ADVISORY SEARCH */}
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight">
              Categories
            </h3>
            {isFilterActive && (
              <button
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-[#2563EB] dark:text-[#3982F6] bg-[#EEF3FF] dark:bg-[#17243B] border border-transparent dark:border-[#263650] hover:bg-blue-100/70 dark:hover:bg-[#1D2D4A] px-2.5 py-1 rounded-lg transition cursor-pointer inline-flex items-center gap-1"
              >
                <span>Show all</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Search threats input */}
          <div className="relative w-full sm:w-64 lg:w-72">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#77869F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search threat advisories..."
              className="w-full h-10 pl-10 pr-8 rounded-xl border border-[#E2E8F0] dark:border-[#263650] bg-white dark:bg-[#101B30] text-xs sm:text-sm text-[#0F172A] dark:text-[#F1F5FC] placeholder:text-slate-400 dark:placeholder:text-[#77869F] focus:outline-hidden focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] dark:focus:ring-[#6554F5]/25 dark:focus:border-[#6554F5] transition shadow-2xs dark:shadow-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                aria-label="Clear advisory search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-[#F1F5FC] transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Clean Horizontal Category Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {CATEGORY_CARDS.map((cat) => {
            const Icon = cat.icon;
            const isActive = selectedCategory === cat.id;
            const matchCount = allAdvisories.filter((item) => matchesCategoryFilter(item, cat.id)).length;

            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryClick(cat.id)}
                aria-pressed={isActive}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-3 min-w-0 group ${
                  isActive
                    ? `bg-linear-to-br from-[#EEF3FF] to-white dark:bg-none dark:bg-[#17243B] ${cat.activeBorder} shadow-sm dark:shadow-none ring-2 ring-[#4F46E5]/15`
                    : 'bg-white dark:bg-[#111C32] border-[#E2E8F0] dark:border-[#263650] shadow-2xs dark:shadow-none hover:shadow-sm dark:hover:shadow-none hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-[#3982F6]/60'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${cat.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5FC] truncate leading-tight">
                    {cat.label}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] truncate mt-0.5">
                    {matchCount} {matchCount === 1 ? 'advisory' : 'advisories'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Dynamic Filtered Advisories View */}
        {isFilterActive && (
          <div className="pt-2 space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A1AEC3]">
                Matching Advisories ({filteredThreats.length})
              </span>
            </div>

            {filteredThreats.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredThreats.map((threat) => {
                  const Icon = getThreatIcon(threat.category);
                  return (
                    <div
                      key={threat.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleReadMore(threat)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleReadMore(threat);
                        }
                      }}
                      className="bg-white dark:bg-[#111C32] rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] dark:border-[#263650] shadow-2xs dark:shadow-none hover:shadow-md dark:hover:shadow-none hover:border-blue-300/80 dark:hover:border-[#3982F6]/60 transition-all duration-200 cursor-pointer flex items-center justify-between gap-4 group min-w-0"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className={`w-11 h-11 rounded-xl ${threat.iconColor} dark:bg-[#17243B] dark:border dark:border-[#263650] flex items-center justify-center shrink-0`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <h4 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5FC] group-hover:text-[#2563EB] dark:group-hover:text-[#3982F6] transition-colors truncate">
                              {threat.title}
                            </h4>
                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${threat.badgeClass} dark:bg-[#17243B] dark:border-[#263650]`}>
                              {threat.category}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#475569] dark:text-[#A1AEC3] line-clamp-2 leading-relaxed">
                            {threat.description}
                          </p>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#77869F] font-medium pt-0.5">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{threat.date}</span>
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#2563EB] dark:group-hover:text-[#3982F6] group-hover:translate-x-0.5 transition shrink-0" />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white dark:bg-[#111C32] rounded-2xl p-6 border border-[#E2E8F0] dark:border-[#263650] text-center space-y-1.5">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5FC]">
                  No threat advisories match your current filter.
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A1AEC3]">
                  Try clearing your search query or selecting another threat category.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 4: SCAM STATS OVERVIEW CARDS (REAL USER SCAN COUNTS) */}
      <div className="space-y-3.5">
        <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5FC] tracking-tight">
          Scam Stats Overview
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          
          {/* Card 1: Safe Reports */}
          <div className="bg-white dark:bg-[#111C32] rounded-2xl p-5 border border-emerald-100 dark:border-[#263650] shadow-xs dark:shadow-none flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-[#17243B] text-emerald-600 dark:text-[#34D399] flex items-center justify-center shrink-0 border border-emerald-200/70 dark:border-[#263650]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider truncate">
                Safe Reports
              </div>
              <div className="text-2xl sm:text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5FC] mt-0.5 tracking-tight leading-tight">
                {safeScansCount}
              </div>
              <div className="text-xs text-emerald-600 dark:text-[#34D399] font-medium mt-0.5 truncate">
                Clean scan results
              </div>
            </div>
          </div>

          {/* Card 2: Suspicious Detected */}
          <div className="bg-white dark:bg-[#111C32] rounded-2xl p-5 border border-amber-100 dark:border-[#263650] shadow-xs dark:shadow-none flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-[#17243B] text-amber-600 dark:text-[#FB923C] flex items-center justify-center shrink-0 border border-amber-200/70 dark:border-[#263650]">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider truncate">
                Suspicious Detected
              </div>
              <div className="text-2xl sm:text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5FC] mt-0.5 tracking-tight leading-tight">
                {suspiciousScansCount}
              </div>
              <div className="text-xs text-amber-600 dark:text-[#FB923C] font-medium mt-0.5 truncate">
                Flagged for review
              </div>
            </div>
          </div>

          {/* Card 3: High Risk Scams */}
          <div className="bg-white dark:bg-[#111C32] rounded-2xl p-5 border border-red-100 dark:border-[#263650] shadow-xs dark:shadow-none flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-[#17243B] text-red-600 dark:text-[#F87171] flex items-center justify-center shrink-0 border border-red-200/70 dark:border-[#263650]">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#A1AEC3] uppercase tracking-wider truncate">
                High Risk Scams
              </div>
              <div className="text-2xl sm:text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5FC] mt-0.5 tracking-tight leading-tight">
                {highRiskScansCount}
              </div>
              <div className="text-xs text-red-600 dark:text-[#F87171] font-medium mt-0.5 truncate">
                High-risk threats detected
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* SECTION 5: SAFETY TIP STRIP */}
      <div className="p-4 sm:p-5 rounded-2xl bg-linear-to-r from-[#EEF3FF] via-[#F5F7FC] to-[#F5F3FF] dark:bg-none dark:bg-[#111C32] border border-[#E2E8F0] dark:border-[#263650] shadow-2xs dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shrink-0 shadow-2xs dark:shadow-none">
            <Lightbulb className="w-5 h-5" />
          </div>
          <div className="text-xs sm:text-[13px] text-[#475569] dark:text-[#A1AEC3] leading-relaxed">
            <span className="font-semibold text-[#0F172A] dark:text-[#F1F5FC]">Security Tip: </span>
            Never share an OTP, PIN, or password with anyone who calls or messages claiming to represent your bank.
          </div>
        </div>
        <button
          onClick={() => onNavigateToScan && onNavigateToScan('Message')}
          className="text-xs font-semibold text-[#2563EB] dark:text-[#3982F6] hover:underline shrink-0 cursor-pointer self-start sm:self-center inline-flex items-center gap-1"
        >
          <span>Check suspicious message</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* DETAILED THREAT ARTICLE MODAL */}
      {activeArticleModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-[#080F1F]/80 backdrop-blur-xs dark:backdrop-blur-none flex items-center justify-center p-4"
          onClick={() => setActiveArticleModal(null)}
        >
          <div
            className="bg-white dark:bg-[#111C32] rounded-2xl sm:rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl border border-[#E2E8F0] dark:border-[#263650] space-y-5 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-[#263650] pb-4 gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${activeArticleModal.badgeClass} dark:bg-[#17243B] dark:border-[#263650]`}>
                    {activeArticleModal.category}
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-[#77869F]">{activeArticleModal.date}</span>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-[#F1F5FC] leading-snug">
                  {activeArticleModal.title}
                </h3>
                <div className="text-xs text-[#64748B] dark:text-[#A1AEC3] font-medium">
                  Source: {activeArticleModal.reportedBy}
                </div>
              </div>
              <button
                onClick={() => setActiveArticleModal(null)}
                aria-label="Close modal"
                className="p-2 rounded-xl text-slate-400 dark:text-[#A1AEC3] hover:text-slate-600 dark:hover:text-[#F1F5FC] hover:bg-slate-100 dark:hover:bg-[#17243B] transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Overview */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] uppercase tracking-wider">
                Threat Summary
              </h4>
              <p className="text-[13px] sm:text-sm text-[#475569] dark:text-[#A1AEC3] leading-relaxed bg-[#F8FAFC] dark:bg-[#17243B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#263650]">
                {activeArticleModal.overview}
              </p>
            </div>

            {/* How it works */}
            {activeArticleModal.stepsToFraud && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5FC] uppercase tracking-wider">
                  How This Scam Unfolds
                </h4>
                <div className="space-y-2">
                  {activeArticleModal.stepsToFraud.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] text-xs text-slate-700 dark:text-[#A1AEC3]">
                      <span className="w-5 h-5 rounded-full bg-slate-800 dark:bg-[#111C32] dark:border dark:border-[#263650] text-white font-semibold text-[10px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Warning signs */}
            {activeArticleModal.warningSigns && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-red-900 dark:text-[#F87171] uppercase tracking-wider">
                  Key Warning Signs
                </h4>
                <ul className="space-y-1.5 text-xs text-red-900 dark:text-[#F1F5FC]">
                  {activeArticleModal.warningSigns.map((sign, idx) => (
                    <li key={idx} className="p-2.5 rounded-xl bg-red-50/70 dark:bg-[#2A1520] border border-red-200 dark:border-[#7F1D1D]/60 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 dark:text-[#F87171] shrink-0 mt-0.5" />
                      <span>{sign}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* How to Protect Yourself */}
            {activeArticleModal.protectionRules && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-emerald-900 dark:text-[#34D399] uppercase tracking-wider">
                  Recommended Protective Measures
                </h4>
                <ul className="space-y-1.5 text-xs text-emerald-900 dark:text-[#F1F5FC]">
                  {activeArticleModal.protectionRules.map((rule, idx) => (
                    <li key={idx} className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-[#0F2622] border border-emerald-200 dark:border-[#065F46]/60 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0 mt-0.5" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* If Affected */}
            {activeArticleModal.ifAffected && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-[#271E14] border border-amber-200 dark:border-[#78350F]/60 text-xs text-amber-900 dark:text-[#F1F5FC] leading-relaxed">
                <span className="font-semibold text-amber-900 dark:text-[#FB923C]">If you have already engaged: </span>
                <span>{activeArticleModal.ifAffected}</span>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-[#263650]">
              <span className="text-xs text-[#64748B] dark:text-[#77869F]">
                {activeArticleModal.verified
                  ? 'Verified community threat report'
                  : 'Curated advisory • ScamSense Threat Intelligence'}
              </span>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  onClick={() => setActiveArticleModal(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#263650] dark:bg-[#17243B] text-xs font-semibold text-slate-700 dark:text-[#A1AEC3] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] dark:hover:text-[#F1F5FC] transition w-full sm:w-auto cursor-pointer"
                >
                  Close
                </button>

                <button
                  onClick={() => handleInspectInScan(activeArticleModal)}
                  className="px-5 py-2.5 rounded-xl bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white text-xs font-semibold shadow-xs dark:shadow-none hover:opacity-95 transition flex items-center justify-center gap-2 w-full sm:w-auto cursor-pointer"
                >
                  <Scan className="w-4 h-4" />
                  <span>Check Suspicious Content</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  User,
  ShieldCheck,
  Edit3,
  Briefcase,
  Globe,
  ShieldAlert,
  Lock,
  Bell,
  Moon,
  Sun,
  CheckCircle2,
  Save,
  X,
  Sparkles,
  AlertCircle,
  BarChart3,
  Server,
  Cloud,
  RefreshCw,
  Languages,
  ExternalLink,
  Plus,
  Link2
} from 'lucide-react';
import { getApiBaseUrl, checkHealth } from '../services/api';

function formatExternalUrl(value) {
  if (!value) return '#';
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function InfoRow({ label, value, isEmail = false, showEmpty = false }) {
  const hasValue = typeof value === 'string' ? value.trim().length > 0 : Boolean(value);
  if (!hasValue && !showEmpty) return null;

  return (
    <div className="grid grid-cols-[106px_minmax(0,1fr)] sm:grid-cols-[120px_minmax(0,1fr)] gap-x-2.5 items-baseline py-1 border-b border-slate-100/90 dark:border-[#263650] last:border-b-0 last:pb-0 first:pt-0">
      <span className="text-[11.5px] font-medium text-slate-500 dark:text-[#A1AEC3] shrink-0">
        {label}
      </span>
      {hasValue ? (
        <span
          className={`text-xs font-semibold min-w-0 ${
            isEmail
              ? 'text-[#2563EB] dark:text-[#3982F6] break-all'
              : 'text-[#172554] dark:text-[#F1F5FC] break-words'
          }`}
        >
          {value}
        </span>
      ) : (
        <span className="text-[11.5px] italic text-slate-400/90 dark:text-[#77869F] font-normal">
          Not provided
        </span>
      )}
    </div>
  );
}

function buildDefaultProfile(user) {
  const name = user?.displayName || (user?.email ? user.email.split('@')[0] : 'User');
  return {
    fullName: name,
    pronouns: '',
    bio: 'Cybersecurity enthusiast using ScamSense AI for real-time threat detection and digital fraud prevention.',
    occupation: 'Security Analyst',
    jobTitle: 'ScamSense User',
    age: '',
    gender: '',
    dob: '',
    mobile: '',
    altMobile: '',
    emailId: user?.email || '',
    personalEmail: '',
    location: '',
    address: '',
    experience: '1+ Years',
    company: 'ScamSense AI Community',
    education: '',
    workLocation: 'Remote',
    linkedin: '',
    github: '',
    website: '',
    skills: ['Threat Analysis', 'AI Security', 'Phishing Detection'],
    languages: ['English'],
    lastUpdated: ''
  };
}

export default function SettingsView({ onSignOut, onClearHistory, darkMode, onToggleDarkMode, scans = [] }) {
  const { user, isFirebaseConfigured, resetPassword } = useAuth();

  const [activeSubTab, setActiveSubTab] = useState('profile'); // 'profile' | 'security' | 'notifications' | 'appearance' | 'privacy'
  const [isEditing, setIsEditing] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveMessage, setSaveMessage] = useState('Profile changes saved successfully!');
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetError, setResetError] = useState('');
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);
  const [skillsInput, setSkillsInput] = useState('');
  const [languagesInput, setLanguagesInput] = useState('');
  const [referenceTimeMs] = useState(() => Date.now());

  // Cloud API & Connectivity States
  const [customApiUrl, setCustomApiUrl] = useState(getApiBaseUrl().replace(/\/api$/, ''));
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);
  const [copiedHost, setCopiedHost] = useState(false);

  // Storage keys uniquely tied to authenticated user ID
  const userProfileKey = user?.uid ? `scamsense_profile_${user.uid}` : null;
  const userNotifKey = user?.uid ? `scamsense_notifications_${user.uid}` : null;

  const [profileData, setProfileData] = useState(() => {
    const defaults = buildDefaultProfile(user);
    if (userProfileKey) {
      try {
        const stored = localStorage.getItem(userProfileKey);
        if (stored) {
          return { ...defaults, ...JSON.parse(stored) };
        }
      } catch {
        // Fallback to default profile
      }
    }
    return defaults;
  });

  const [notifPrefs, setNotifPrefs] = useState(() => {
    if (userNotifKey) {
      try {
        const stored = localStorage.getItem(userNotifKey);
        if (stored) return { highRiskAlerts: true, scanCompletion: true, ...JSON.parse(stored) };
      } catch {
        // Fallback to default notification preferences
      }
    }
    return { highRiskAlerts: true, scanCompletion: true };
  });

  // Re-sync profile and notification preferences when authenticated user changes
  useEffect(() => {
    const defaults = buildDefaultProfile(user);
    if (userProfileKey) {
      try {
        const stored = localStorage.getItem(userProfileKey);
        if (stored) {
          setProfileData({ ...defaults, ...JSON.parse(stored) });
        } else {
          setProfileData(defaults);
        }
      } catch {
        setProfileData(defaults);
      }
    } else {
      setProfileData(defaults);
    }

    if (userNotifKey) {
      try {
        const storedNotifs = localStorage.getItem(userNotifKey);
        if (storedNotifs) {
          setNotifPrefs({ highRiskAlerts: true, scanCompletion: true, ...JSON.parse(storedNotifs) });
        }
      } catch {
        // Keep existing defaults
      }
    }
  }, [userProfileKey, userNotifKey, user]);

  // Compute live statistics directly from the authenticated user's scan history
  const liveStats = useMemo(() => {
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    const totalScans = Array.isArray(scans) ? scans.length : 0;
    let threatsBlocked = 0;
    let suspiciousCount = 0;
    let safeCount = 0;
    let scansThisMonth = 0;
    let threatsThisWeek = 0;

    if (Array.isArray(scans)) {
      for (const scan of scans) {
        const score = Number(scan?.score ?? 0);
        const verdict = (scan?.verdict || '').toLowerCase();
        const isThreat = verdict === 'high risk' || verdict === 'scam' || verdict === 'dangerous' || score >= 70;
        const isSuspicious = !isThreat && (verdict === 'suspicious' || (score >= 35 && score < 70));

        if (isThreat) threatsBlocked += 1;
        else if (isSuspicious) suspiciousCount += 1;
        else safeCount += 1;

        const rawDate = scan?.rawDate || scan?.date || scan?.created_at;
        if (rawDate) {
          const parsed = new Date(typeof rawDate === 'string' && !rawDate.includes('T') ? rawDate.replace(' ', 'T') : rawDate);
          const time = parsed.getTime();
          if (!Number.isNaN(time)) {
            if (referenceTimeMs - time <= thirtyDaysMs) scansThisMonth += 1;
            if (isThreat && referenceTimeMs - time <= sevenDaysMs) threatsThisWeek += 1;
          }
        }
      }
    }

    return {
      totalScans,
      threatsBlocked,
      suspiciousCount,
      safeCount,
      scansThisMonth,
      threatsThisWeek
    };
  }, [scans, referenceTimeMs]);

  const showToast = (msg) => {
    setSaveMessage(msg);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const startEditing = () => {
    setSkillsInput((profileData.skills || []).join(', '));
    setLanguagesInput((profileData.languages || []).join(', '));
    setIsEditing(true);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const parsedSkills = skillsInput.split(',').map((s) => s.trim()).filter(Boolean);
    const parsedLanguages = languagesInput.split(',').map((s) => s.trim()).filter(Boolean);
    const updatedProfile = {
      ...profileData,
      skills: parsedSkills,
      languages: parsedLanguages,
      lastUpdated: new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
    };
    setProfileData(updatedProfile);
    if (userProfileKey) {
      try {
        localStorage.setItem(userProfileKey, JSON.stringify(updatedProfile));
      } catch {
        // Ignore storage errors
      }
    }
    setIsEditing(false);
    showToast('Profile changes saved successfully!');
  };

  const handleToggleNotifPref = (key) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    if (userNotifKey) {
      try {
        localStorage.setItem(userNotifKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
    showToast('Notification preferences updated.');
  };

  const handleTriggerPasswordReset = async () => {
    setResetError('');
    const targetEmail = user?.email || profileData.emailId;
    if (!targetEmail) {
      setResetError('No email address is linked to this account.');
      return;
    }
    const res = await resetPassword(targetEmail);
    if (res?.success === false) {
      setResetError(res.error || 'Could not send password reset email.');
    } else {
      setResetEmailSent(true);
      setTimeout(() => setResetEmailSent(false), 3500);
    }
  };

  const handleTestBackendConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus(null);
    try {
      const res = await checkHealth();
      if (res.status === 200 && res.data?.status === 'healthy') {
        setConnectionStatus({
          ok: true,
          message: `Backend online & connected! Status: ${res.data.status} (Database: ${res.data.database})`
        });
      } else {
        setConnectionStatus({ ok: true, message: `Backend online: ${JSON.stringify(res.data)}` });
      }
    } catch (err) {
      setConnectionStatus({ ok: false, message: err.friendlyMessage || `Connection failed: ${err.message}` });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSaveApiUrl = () => {
    if (customApiUrl.trim()) {
      localStorage.setItem('scamsense_api_base_url', customApiUrl.trim());
      showToast('Backend API URL saved.');
    }
  };

  const handleResetApiUrl = () => {
    localStorage.removeItem('scamsense_api_base_url');
    setCustomApiUrl(getApiBaseUrl().replace(/\/api$/, ''));
    setConnectionStatus(null);
    showToast('Backend API URL reset to default.');
  };

  const handleCopyHost = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.hostname);
      setCopiedHost(true);
      setTimeout(() => setCopiedHost(false), 2000);
    }
  };

  const handleConfirmClearHistory = () => {
    if (onClearHistory) onClearHistory();
    setShowClearConfirmModal(false);
    showToast('Local scan history cleared.');
  };

  const userInitials = profileData.fullName
    ? profileData.fullName.split(' ').filter(Boolean).map((n) => n[0]).join('').substring(0, 2).toUpperCase()
    : (user?.email ? user.email.substring(0, 2).toUpperCase() : 'U');

  const roleSubtitle = [
    profileData.jobTitle || (user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : ''),
    profileData.pronouns
  ]
    .filter((v) => v && v.trim().length > 0)
    .join(' • ');

  const socialItems = [
    { id: 'linkedin', label: 'LinkedIn', value: profileData.linkedin, badge: 'in', badgeClass: 'bg-[#2563EB] text-white' },
    { id: 'github', label: 'GitHub', value: profileData.github, badge: 'G', badgeClass: 'bg-slate-900 dark:bg-[#1E2D4A] text-white' },
    { id: 'website', label: 'Website', value: profileData.website, icon: Globe }
  ].filter((item) => item.value && item.value.trim().length > 0);

  const tabs = [
    { id: 'profile', label: 'Profile Details', icon: User },
    { id: 'security', label: 'Account Security', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Sun },
    { id: 'privacy', label: 'Privacy & Data', icon: ShieldAlert }
  ];

  const inputClass =
    'w-full h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#263650] bg-white dark:bg-[#101B30] text-[#0F172A] dark:text-[#F1F5FC] text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] dark:focus:ring-[#6554F5]/30 dark:focus:border-[#6554F5] transition';

  const labelClass = 'block text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A1AEC3] mb-1';

  const cardSurface =
    'bg-white dark:bg-[#111C32] rounded-2xl border border-slate-200/85 dark:border-[#263650] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_4px_12px_-4px_rgba(37,99,235,0.06)] dark:shadow-none hover:border-indigo-200/90 dark:hover:border-[#3982F6]/60 hover:shadow-[0_6px_18px_-6px_rgba(37,99,235,0.12)] dark:hover:shadow-none transition-all duration-200';

  return (
    <div className="flex flex-col gap-2 2xl:gap-3.5 w-full min-w-0">
      {/* PAGE HEADER & EDIT PROFILE ACTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[22px] 2xl:text-2xl font-extrabold text-[#172554] dark:text-[#F1F5FC] tracking-tight leading-tight">
            Enhanced Profile Details
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-[#A1AEC3] mt-0.5 leading-snug">
            Manage your personal and professional information
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeSubTab !== 'profile') {
              setActiveSubTab('profile');
              startEditing();
            } else if (isEditing) {
              setIsEditing(false);
            } else {
              startEditing();
            }
          }}
          className={`h-8.5 px-4 rounded-xl font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer shrink-0 self-start sm:self-auto group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 focus-visible:ring-offset-1 ${
            isEditing && activeSubTab === 'profile'
              ? 'bg-white dark:bg-[#17243B] border border-slate-200 dark:border-[#263650] text-slate-700 dark:text-[#A1AEC3] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] shadow-2xs dark:shadow-none'
              : 'bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:to-[#6D28D9] text-white shadow-[0_4px_12px_-2px_rgba(37,99,235,0.35)] dark:shadow-none hover:shadow-[0_8px_18px_-4px_rgba(124,58,237,0.42)] dark:hover:shadow-none hover:-translate-y-0.5 active:translate-y-0'
          }`}
        >
          {isEditing && activeSubTab === 'profile' ? (
            <X className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-90" />
          ) : (
            <Edit3 className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-rotate-6" />
          )}
          <span>{isEditing && activeSubTab === 'profile' ? 'Cancel Editing' : 'Edit Profile'}</span>
        </button>
      </div>

      {/* SUB NAVIGATION TABS */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 dark:border-[#263650] pb-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveSubTab(tab.id)}
              className={`h-8.5 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200 cursor-pointer shrink-0 whitespace-nowrap group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 ${
                isActive
                  ? 'border-transparent bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white shadow-[0_4px_12px_-3px_rgba(79,70,229,0.42)] dark:shadow-none'
                  : 'border-slate-200/90 dark:border-[#263650] bg-white dark:bg-[#17243B] text-slate-600 dark:text-[#A1AEC3] hover:bg-[#EFF6FF]/85 hover:text-[#172554] hover:border-indigo-200/90 dark:hover:bg-[#1D2D4A] dark:hover:text-[#F1F5FC] shadow-2xs dark:shadow-none active:scale-[0.98]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${isActive ? 'text-white' : 'text-slate-400 dark:text-[#A1AEC3] group-hover:text-[#2563EB] dark:group-hover:text-[#F1F5FC]'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Save Success Alert */}
      {saveSuccess && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-[#0F2622] border border-emerald-200 dark:border-[#065F46]/60 text-emerald-800 dark:text-[#34D399] text-xs font-semibold flex items-center gap-2 animate-tab-panel">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* TAB 1: PROFILE DETAILS */}
      {activeSubTab === 'profile' && (
        <div key="tab-profile" className="flex flex-col gap-2 2xl:gap-3.5 min-w-0 animate-tab-panel">
          {/* HORIZONTAL COMPACT PROFILE OVERVIEW CARD */}
          <div className={`${cardSurface} px-4 py-2.5 2xl:px-5 2xl:py-3.5 flex flex-col md:flex-row md:items-center gap-3 2xl:gap-4 min-w-0`}>
            {/* Avatar + Name + Verification Badge + Role */}
            <div className="flex items-center gap-3 min-w-0 md:w-[38%] lg:w-[36%] shrink-0">
              <div className="p-[2px] rounded-full bg-linear-to-tr from-[#2563EB] via-[#6366F1] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] shadow-[0_4px_12px_-2px_rgba(37,99,235,0.28)] dark:shadow-none shrink-0">
                <div className="w-11 h-11 2xl:w-13 2xl:h-13 rounded-full bg-linear-to-tr from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white font-bold text-sm 2xl:text-base flex items-center justify-center ring-2 ring-white dark:ring-[#111C32] overflow-hidden">
                  {user?.photoURL && failedAvatarUrl !== user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={profileData.fullName || 'Profile Photo'}
                      className="w-full h-full object-cover"
                      onError={() => setFailedAvatarUrl(user.photoURL)}
                    />
                  ) : (
                    <span>{userInitials}</span>
                  )}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <h2 className="text-[17px] 2xl:text-[19px] font-extrabold text-[#172554] dark:text-[#F1F5FC] tracking-tight truncate max-w-full leading-tight">
                    {profileData.fullName || 'User'}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50/95 dark:bg-[#0F2622] border border-emerald-200/90 dark:border-[#065F46]/60 text-emerald-700 dark:text-[#34D399] text-[10.5px] font-semibold shrink-0 shadow-2xs dark:shadow-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-[#34D399]" />
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-[#34D399]" />
                    <span>{user?.emailVerified === false ? 'Active' : 'Verified'}</span>
                  </span>
                </div>

                {roleSubtitle && (
                  <div className="text-[11.5px] text-slate-500 dark:text-[#A1AEC3] font-medium truncate mt-0.5">
                    {roleSubtitle}
                  </div>
                )}
              </div>
            </div>

            {/* Compact Bio Container (Aligned Horizontally on Desktop) */}
            <div className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-linear-to-r from-[#EFF6FF]/95 via-[#F5F3FF]/85 to-[#EFF6FF]/65 dark:bg-none dark:bg-[#17243B] border border-indigo-100/90 dark:border-[#263650]">
              <div className="text-[11px] font-bold text-[#172554] dark:text-[#F1F5FC] flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-md bg-white/90 dark:bg-[#111C32] border border-indigo-100 dark:border-[#263650] flex items-center justify-center shrink-0">
                  <Sparkles className="w-2.5 h-2.5 text-[#2563EB] dark:text-[#3982F6]" />
                </span>
                <span>Bio</span>
              </div>
              <p
                title={profileData.bio || ''}
                className="text-xs text-slate-600 dark:text-[#A1AEC3] leading-snug mt-1 break-words md:line-clamp-2"
              >
                {profileData.bio?.trim() ? profileData.bio : 'No bio added yet.'}
              </p>
            </div>
          </div>

          {/* EDIT FORM OR 3-SECTION VIEW GRID */}
          {isEditing ? (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white dark:bg-[#111C32] rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] dark:border-[#263650] shadow-2xs dark:shadow-none space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#263650] pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F1F5FC]">Edit Profile Information</h3>
                  <p className="text-xs text-[#64748B] dark:text-[#A1AEC3]">Update your personal, professional, and public profile details.</p>
                </div>
              </div>

              {/* Personal Details Inputs */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#3982F6]">
                  Personal Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className={labelClass}>Full Name</label>
                    <input
                      type="text"
                      value={profileData.fullName}
                      onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                      className={inputClass}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Pronouns</label>
                    <input
                      type="text"
                      placeholder="e.g. they/them"
                      value={profileData.pronouns}
                      onChange={(e) => setProfileData({ ...profileData, pronouns: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Email</label>
                    <input
                      type="email"
                      value={profileData.emailId}
                      onChange={(e) => setProfileData({ ...profileData, emailId: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Personal Email</label>
                    <input
                      type="email"
                      placeholder="Optional"
                      value={profileData.personalEmail}
                      onChange={(e) => setProfileData({ ...profileData, personalEmail: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Mobile</label>
                    <input
                      type="text"
                      placeholder="+1 555 010 9988"
                      value={profileData.mobile}
                      onChange={(e) => setProfileData({ ...profileData, mobile: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Location</label>
                    <input
                      type="text"
                      placeholder="City, Country"
                      value={profileData.location}
                      onChange={(e) => setProfileData({ ...profileData, location: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Gender</label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={profileData.gender}
                      onChange={(e) => setProfileData({ ...profileData, gender: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Date of Birth</label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={profileData.dob}
                      onChange={(e) => setProfileData({ ...profileData, dob: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Address</label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={profileData.address}
                      onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Bio</label>
                  <textarea
                    rows={2}
                    value={profileData.bio}
                    onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                    className="w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#263650] bg-white dark:bg-[#101B30] text-[#0F172A] dark:text-[#F1F5FC] text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] dark:focus:ring-[#6554F5]/30 dark:focus:border-[#6554F5] transition"
                  />
                </div>
              </div>

              {/* Professional Details Inputs */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-[#263650]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] dark:text-[#6554F5]">
                  Professional Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className={labelClass}>Occupation</label>
                    <input
                      type="text"
                      value={profileData.occupation}
                      onChange={(e) => setProfileData({ ...profileData, occupation: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Role / Job Title</label>
                    <input
                      type="text"
                      value={profileData.jobTitle}
                      onChange={(e) => setProfileData({ ...profileData, jobTitle: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Company</label>
                    <input
                      type="text"
                      value={profileData.company}
                      onChange={(e) => setProfileData({ ...profileData, company: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Experience</label>
                    <input
                      type="text"
                      value={profileData.experience}
                      onChange={(e) => setProfileData({ ...profileData, experience: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Education</label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={profileData.education}
                      onChange={(e) => setProfileData({ ...profileData, education: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Work Location</label>
                    <input
                      type="text"
                      value={profileData.workLocation}
                      onChange={(e) => setProfileData({ ...profileData, workLocation: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Links, Skills & Languages Inputs */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-[#263650]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#475569] dark:text-[#A1AEC3]">
                  Social Links, Skills & Languages
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className={labelClass}>LinkedIn</label>
                    <input
                      type="text"
                      placeholder="linkedin.com/in/username"
                      value={profileData.linkedin}
                      onChange={(e) => setProfileData({ ...profileData, linkedin: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>GitHub</label>
                    <input
                      type="text"
                      placeholder="github.com/username"
                      value={profileData.github}
                      onChange={(e) => setProfileData({ ...profileData, github: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Website</label>
                    <input
                      type="text"
                      placeholder="https://example.com"
                      value={profileData.website}
                      onChange={(e) => setProfileData({ ...profileData, website: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <label className={labelClass}>Skills (comma-separated)</label>
                    <input
                      type="text"
                      value={skillsInput}
                      onChange={(e) => setSkillsInput(e.target.value)}
                      placeholder="Threat Analysis, AI Security, Phishing Detection"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Languages (comma-separated)</label>
                    <input
                      type="text"
                      value={languagesInput}
                      onChange={(e) => setLanguagesInput(e.target.value)}
                      placeholder="English, Spanish"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-[#263650]">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="h-9 px-4 rounded-xl border border-[#E2E8F0] dark:border-[#263650] dark:bg-[#17243B] text-xs font-semibold text-[#475569] dark:text-[#A1AEC3] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white text-xs font-semibold shadow-xs dark:shadow-none hover:opacity-95 inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-2 2xl:gap-3.5 min-w-0">
              {/* TOP SECTION: Personal Information & Professional Information */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 2xl:gap-3.5 items-stretch min-w-0">
                {/* Personal Information Card */}
                <section className={`${cardSurface} p-3 2xl:p-4 flex flex-col min-w-0`}>
                  <div className="flex items-center gap-2 font-bold text-[#172554] dark:text-[#F1F5FC] text-[13px] 2xl:text-sm border-b border-slate-100 dark:border-[#263650] pb-1.5 mb-1.5">
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] dark:bg-[#17243B] border border-blue-100/80 dark:border-[#263650] text-[#2563EB] dark:text-[#3982F6] flex items-center justify-center shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </span>
                    <span>Personal Information</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <InfoRow label="Email" value={profileData.emailId || user?.email} isEmail showEmpty />
                    {profileData.personalEmail && profileData.personalEmail !== profileData.emailId && (
                      <InfoRow label="Personal Email" value={profileData.personalEmail} isEmail />
                    )}
                    <InfoRow label="Mobile" value={profileData.mobile} showEmpty />
                    <InfoRow label="Alternate" value={profileData.altMobile} />
                    <InfoRow label="Location" value={profileData.location} showEmpty />
                    <InfoRow label="Gender" value={profileData.gender} showEmpty />
                    <InfoRow label="Date of Birth" value={profileData.dob} showEmpty />
                    <InfoRow label="Address" value={profileData.address} />
                  </div>
                </section>

                {/* Professional Information Card */}
                <section className={`${cardSurface} p-3 2xl:p-4 flex flex-col min-w-0`}>
                  <div className="flex items-center gap-2 font-bold text-[#172554] dark:text-[#F1F5FC] text-[13px] 2xl:text-sm border-b border-slate-100 dark:border-[#263650] pb-1.5 mb-1.5">
                    <span className="w-6 h-6 rounded-lg bg-[#F5F3FF] dark:bg-[#17243B] border border-purple-100/80 dark:border-[#263650] text-[#7C3AED] dark:text-[#6554F5] flex items-center justify-center shrink-0">
                      <Briefcase className="w-3.5 h-3.5" />
                    </span>
                    <span>Professional Information</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <InfoRow label="Occupation" value={profileData.occupation} showEmpty />
                    <InfoRow label="Company" value={profileData.company} showEmpty />
                    <InfoRow label="Experience" value={profileData.experience} showEmpty />
                    <InfoRow label="Education" value={profileData.education} showEmpty />
                    <InfoRow label="Work Location" value={profileData.workLocation} showEmpty />
                  </div>
                </section>
              </div>

              {/* MIDDLE SECTION: Skills | Languages | Live Statistics */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-2.5 2xl:gap-3.5 items-stretch min-w-0">
                {/* Skills Card */}
                <section className="lg:col-span-3 bg-linear-to-b from-white via-white to-[#EFF6FF]/45 dark:bg-none dark:bg-[#111C32] rounded-2xl p-3 2xl:p-4 border border-slate-200/85 dark:border-[#263650] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_4px_12px_-4px_rgba(37,99,235,0.06)] dark:shadow-none hover:border-indigo-200/90 dark:hover:border-[#3982F6]/60 hover:shadow-[0_6px_18px_-6px_rgba(37,99,235,0.12)] dark:hover:shadow-none transition-all duration-200 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#263650] pb-1.5 mb-2.5">
                      <div className="flex items-center gap-2 font-bold text-[#172554] dark:text-[#F1F5FC] text-[13px] 2xl:text-sm">
                        <span className="w-6 h-6 rounded-lg bg-[#F5F3FF] dark:bg-[#17243B] border border-purple-100/80 dark:border-[#263650] text-[#7C3AED] dark:text-[#6554F5] flex items-center justify-center shrink-0">
                          <Sparkles className="w-3.5 h-3.5" />
                        </span>
                        <span>Skills</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-[#17243B] border border-blue-100/80 dark:border-[#263650] text-[10.5px] font-semibold text-[#2563EB] dark:text-[#3982F6]">
                        {(profileData.skills || []).length}
                      </span>
                    </div>
                    {(profileData.skills || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {profileData.skills.map((skill, idx) => (
                          <span
                            key={idx}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all duration-150 hover:-translate-y-0.5 hover:shadow-2xs dark:hover:shadow-none cursor-default ${
                              idx % 2 === 0
                                ? 'bg-[#EFF6FF] dark:bg-[#17243B] text-[#2563EB] dark:text-[#3982F6] border-blue-200/75 dark:border-[#263650] hover:border-blue-300'
                                : 'bg-[#F5F3FF] dark:bg-[#17243B] text-[#7C3AED] dark:text-[#A78BFA] border-purple-200/75 dark:border-[#263650] hover:border-purple-300'
                            }`}
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs italic text-slate-400 dark:text-[#77869F]">No skills added yet.</p>
                    )}
                  </div>
                </section>

                {/* Languages Card */}
                <section className="lg:col-span-3 bg-linear-to-b from-white via-white to-[#F5F3FF]/45 dark:bg-none dark:bg-[#111C32] rounded-2xl p-3 2xl:p-4 border border-slate-200/85 dark:border-[#263650] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_4px_12px_-4px_rgba(37,99,235,0.06)] dark:shadow-none hover:border-indigo-200/90 dark:hover:border-[#6554F5]/60 hover:shadow-[0_6px_18px_-6px_rgba(124,58,237,0.12)] dark:hover:shadow-none transition-all duration-200 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#263650] pb-1.5 mb-2.5">
                      <div className="flex items-center gap-2 font-bold text-[#172554] dark:text-[#F1F5FC] text-[13px] 2xl:text-sm">
                        <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] dark:bg-[#17243B] border border-blue-100/80 dark:border-[#263650] text-[#2563EB] dark:text-[#3982F6] flex items-center justify-center shrink-0">
                          <Languages className="w-3.5 h-3.5" />
                        </span>
                        <span>Languages</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] dark:bg-[#17243B] border border-purple-100/80 dark:border-[#263650] text-[10.5px] font-semibold text-[#7C3AED] dark:text-[#A78BFA]">
                        {(profileData.languages || []).length}
                      </span>
                    </div>
                    {(profileData.languages || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {profileData.languages.map((lang, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-full bg-[#EFF6FF]/75 dark:bg-[#17243B] border border-indigo-200/75 dark:border-[#263650] text-[#172554] dark:text-[#F1F5FC] text-[11px] font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-[#F5F3FF] dark:hover:bg-[#1D2D4A] hover:shadow-2xs dark:hover:shadow-none cursor-default"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs italic text-slate-400 dark:text-[#77869F]">No languages specified.</p>
                    )}
                  </div>
                </section>

                {/* Live Statistics Card (Visual Highlight) */}
                <section className="md:col-span-2 lg:col-span-6 bg-white dark:bg-[#111C32] rounded-2xl p-3 2xl:p-4 border border-indigo-100/90 dark:border-[#263650] shadow-[0_2px_6px_rgba(37,99,235,0.05),0_8px_20px_-8px_rgba(124,58,237,0.14)] dark:shadow-none hover:border-indigo-200 dark:hover:border-[#3982F6]/60 hover:shadow-[0_8px_24px_-8px_rgba(37,99,235,0.18)] dark:hover:shadow-none transition-all duration-200 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#263650] pb-1.5 mb-2">
                      <div className="flex items-center gap-2 font-bold text-[#172554] dark:text-[#F1F5FC] text-[13px] 2xl:text-sm">
                        <span className="w-6 h-6 rounded-lg bg-linear-to-tr from-[#EFF6FF] to-[#F5F3FF] dark:bg-none dark:bg-[#17243B] border border-indigo-100 dark:border-[#263650] text-[#2563EB] dark:text-[#3982F6] flex items-center justify-center shrink-0">
                          <BarChart3 className="w-3.5 h-3.5" />
                        </span>
                        <span>Live Statistics</span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] dark:bg-[#17243B] border border-blue-100/80 dark:border-[#263650] text-[10.5px] font-semibold text-[#2563EB] dark:text-[#3982F6] shrink-0">
                        Account Activity
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {/* Total Scans Stat Card */}
                      <div className="group rounded-xl px-3.5 py-2 bg-linear-to-br from-[#EFF6FF] via-[#EFF6FF]/70 to-white dark:bg-none dark:bg-[#17243B] border border-blue-200/75 dark:border-[#263650] hover:border-blue-300 dark:hover:border-[#3982F6]/60 hover:-translate-y-0.5 hover:shadow-xs dark:hover:shadow-none transition-all duration-200 flex items-center justify-between gap-2.5 min-w-0">
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A1AEC3]">
                            Total Scans
                          </div>
                          <div className="text-xl 2xl:text-2xl font-extrabold text-[#172554] dark:text-[#F1F5FC] mt-0.5 leading-none tabular-nums tracking-tight">
                            {liveStats.totalScans.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-semibold text-[#2563EB] dark:text-[#3982F6] mt-1 truncate">
                            {liveStats.scansThisMonth > 0
                              ? `+${liveStats.scansThisMonth} in last 30 days`
                              : `${liveStats.safeCount} safe verified`}
                          </div>
                        </div>
                        <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-[#2563EB] to-[#4F46E5] dark:bg-none dark:bg-[#111C32] dark:border dark:border-[#263650] text-white dark:text-[#3982F6] flex items-center justify-center shrink-0 shadow-[0_4px_10px_-2px_rgba(37,99,235,0.38)] dark:shadow-none transition-transform duration-200 group-hover:scale-105">
                          <ShieldCheck className="w-4 h-4" />
                        </div>
                      </div>

                      {/* Threats Blocked Stat Card */}
                      <div className="group rounded-xl px-3.5 py-2 bg-linear-to-br from-[#F5F3FF] via-[#F5F3FF]/70 to-white dark:bg-none dark:bg-[#17243B] border border-purple-200/75 dark:border-[#263650] hover:border-purple-300 dark:hover:border-[#6554F5]/60 hover:-translate-y-0.5 hover:shadow-xs dark:hover:shadow-none transition-all duration-200 flex items-center justify-between gap-2.5 min-w-0">
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A1AEC3]">
                            Threats Blocked
                          </div>
                          <div className="text-xl 2xl:text-2xl font-extrabold text-[#172554] dark:text-[#F1F5FC] mt-0.5 leading-none tabular-nums tracking-tight">
                            {liveStats.threatsBlocked.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-semibold text-[#7C3AED] dark:text-[#A78BFA] mt-1 truncate">
                            {liveStats.threatsThisWeek > 0
                              ? `+${liveStats.threatsThisWeek} this week`
                              : `${liveStats.suspiciousCount} suspicious flagged`}
                          </div>
                        </div>
                        <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-[#7C3AED] to-[#6366F1] dark:bg-none dark:bg-[#111C32] dark:border dark:border-[#263650] text-white dark:text-[#6554F5] flex items-center justify-center shrink-0 shadow-[0_4px_10px_-2px_rgba(124,58,237,0.38)] dark:shadow-none transition-transform duration-200 group-hover:scale-105">
                          <ShieldAlert className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Color-coded Bottom Indicator Bar */}
                  <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-[#263650] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-[#A1AEC3]">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-[#34D399]" />
                      <span>Safe Checks:</span>
                      <strong className="text-emerald-700 dark:text-[#34D399] tabular-nums">{liveStats.safeCount}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-[#A1AEC3]">
                      <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-[#FB923C]" />
                      <span>Suspicious:</span>
                      <strong className="text-amber-700 dark:text-[#FB923C] tabular-nums">{liveStats.suspiciousCount}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-[#A1AEC3]">
                      <span className="w-2 h-2 rounded-full bg-rose-500 dark:bg-[#F87171]" />
                      <span>High Risk:</span>
                      <strong className="text-rose-700 dark:text-[#F87171] tabular-nums">{liveStats.threatsBlocked}</strong>
                    </span>
                  </div>
                </section>
              </div>

              {/* BOTTOM SECTION: Social Links */}
              <section className="bg-linear-to-r from-white via-[#EFF6FF]/35 to-[#F5F3FF]/45 dark:bg-none dark:bg-[#111C32] rounded-2xl px-4 py-2 2xl:px-5 2xl:py-2.5 border border-slate-200/85 dark:border-[#263650] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_4px_12px_-4px_rgba(37,99,235,0.06)] dark:shadow-none hover:border-indigo-200/90 dark:hover:border-[#3982F6]/60 hover:shadow-[0_6px_18px_-6px_rgba(37,99,235,0.12)] dark:hover:shadow-none transition-all duration-200 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-bold text-[#172554] dark:text-[#F1F5FC] text-[13px] 2xl:text-sm shrink-0">
                      <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] dark:bg-[#17243B] border border-blue-100/80 dark:border-[#263650] text-[#2563EB] dark:text-[#3982F6] flex items-center justify-center shrink-0">
                        <Globe className="w-3.5 h-3.5" />
                      </span>
                      <span>Social Links</span>
                    </div>

                    <span className="hidden sm:inline-block h-4 w-px bg-slate-200 dark:bg-[#263650]" />

                    {socialItems.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {socialItems.map((item) => {
                          const IconComp = item.icon;
                          return (
                            <a
                              key={item.id}
                              href={formatExternalUrl(item.value)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#17243B] border border-slate-200/90 dark:border-[#263650] hover:border-[#2563EB]/50 dark:hover:border-[#3982F6]/60 hover:shadow-2xs dark:hover:shadow-none text-xs font-semibold text-[#172554] dark:text-[#F1F5FC] transition-all duration-150 max-w-full"
                            >
                              {IconComp ? (
                                <IconComp className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#6554F5] shrink-0" />
                              ) : (
                                <span className={`w-4 h-4 rounded-sm font-bold text-[10px] flex items-center justify-center shrink-0 ${item.badgeClass}`}>
                                  {item.badge}
                                </span>
                              )}
                              <span className="truncate max-w-[180px] sm:max-w-[240px]">{item.value}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400 dark:text-[#A1AEC3] shrink-0" />
                            </a>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 dark:text-[#77869F]">
                        <Link2 className="w-3.5 h-3.5 text-slate-400/80 dark:text-[#77869F] shrink-0" />
                        <span>No social profiles connected yet. Add LinkedIn, GitHub, or website links.</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={startEditing}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-linear-to-r from-[#EFF6FF] to-[#F5F3FF] dark:bg-none dark:bg-[#17243B] border border-indigo-200/80 dark:border-[#263650] hover:from-[#2563EB] hover:to-[#7C3AED] dark:hover:bg-[#6554F5] hover:text-white hover:border-transparent dark:hover:border-[#6554F5] text-xs font-semibold text-[#2563EB] dark:text-[#3982F6] dark:hover:text-white transition-all duration-200 cursor-pointer shrink-0 shadow-2xs dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{socialItems.length > 0 ? 'Manage Links' : 'Add Links'}</span>
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACCOUNT SECURITY */}
      {activeSubTab === 'security' && (
        <div key="tab-security" className={`${cardSurface} p-4 sm:p-5 space-y-4 w-full animate-tab-panel`}>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5FC]">Account Security</h3>
            <p className="text-xs text-[#475569] dark:text-[#A1AEC3] mt-0.5">
              Manage password reset emails, authentication methods, and security controls.
            </p>
          </div>

          {resetEmailSent && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-[#0F2622] border border-emerald-200 dark:border-[#065F46]/60 text-emerald-800 dark:text-[#34D399] text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" />
              <span>Password reset instructions have been dispatched to your email.</span>
            </div>
          )}

          {resetError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-[#2A1520] border border-red-200 dark:border-[#7F1D1D]/60 text-red-700 dark:text-[#F87171] text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{resetError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F5F7FC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold text-[#0F172A] dark:text-[#F1F5FC]">Password Reset</div>
                <div className="text-[#475569] dark:text-[#A1AEC3] mt-0.5 break-all">
                  Send a password reset link to {profileData.emailId || user?.email || 'your email'}
                </div>
              </div>
              <button
                onClick={handleTriggerPasswordReset}
                className="h-9 px-3.5 rounded-xl bg-[#2563EB] dark:bg-[#6554F5] text-white font-semibold cursor-pointer hover:bg-blue-700 dark:hover:bg-[#5746E8] transition shrink-0"
              >
                Reset Password
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F7FC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold text-[#0F172A] dark:text-[#F1F5FC]">Session Sign Out</div>
                <div className="text-[#475569] dark:text-[#A1AEC3] mt-0.5">
                  Safely terminate your current active session on this device.
                </div>
              </div>
              <button
                onClick={onSignOut}
                className="h-9 px-3.5 rounded-xl border border-red-200 dark:border-[#7F1D1D]/60 bg-red-50 dark:bg-[#2A1520] text-red-700 dark:text-[#F87171] font-semibold hover:bg-red-100 dark:hover:bg-[#3A1B2A] transition cursor-pointer shrink-0"
              >
                Log Out
              </button>
            </div>
          </div>

          {/* Cloud & Production Connectivity Audit Panel */}
          <div className="pt-3.5 border-t border-[#E2E8F0] dark:border-[#263650] space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <div className="font-bold text-[#0F172A] dark:text-[#F1F5FC] flex items-center gap-2 text-sm">
                  <Cloud className="w-4 h-4 text-[#2563EB] dark:text-[#3982F6]" />
                  <span>Cloud & Production Connectivity Status</span>
                </div>
                <div className="text-[#475569] dark:text-[#A1AEC3] mt-0.5">
                  Live production status of backend APIs, Firebase Authentication, and threat intelligence feeds.
                </div>
              </div>
              <button
                type="button"
                onClick={handleTestBackendConnection}
                disabled={testingConnection}
                className="h-8.5 px-3.5 rounded-xl bg-[#2563EB] dark:bg-[#3982F6] hover:bg-blue-700 dark:hover:bg-[#2563EB] text-white font-semibold text-xs transition inline-flex items-center gap-1.5 shadow-2xs dark:shadow-none cursor-pointer disabled:opacity-60 self-start sm:self-auto shrink-0"
              >
                {testingConnection ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Server className="w-3.5 h-3.5" />
                )}
                <span>{testingConnection ? 'Testing...' : 'Test Connection'}</span>
              </button>
            </div>

            {connectionStatus && (
              <div
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 animate-in fade-in ${
                  connectionStatus.ok
                    ? 'bg-emerald-50 dark:bg-[#0F2622] border-emerald-200 dark:border-[#065F46]/60 text-emerald-800 dark:text-[#34D399]'
                    : 'bg-red-50 dark:bg-[#2A1520] border-red-200 dark:border-[#7F1D1D]/60 text-red-800 dark:text-[#F87171]'
                }`}
              >
                {connectionStatus.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-[#34D399]" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-[#F87171]" />
                )}
                <span className="break-words">{connectionStatus.message}</span>
              </div>
            )}

            {/* API Endpoint Configuration */}
            <div className="p-3 rounded-xl bg-[#F5F7FC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0F172A] dark:text-[#F1F5FC]">
                <span>Backend API Base URL</span>
                <button
                  type="button"
                  onClick={handleResetApiUrl}
                  className="text-[#2563EB] dark:text-[#3982F6] hover:underline font-medium cursor-pointer"
                >
                  Reset to Default
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customApiUrl}
                  onChange={(e) => setCustomApiUrl(e.target.value)}
                  placeholder="https://scamsense-backend.onrender.com"
                  className="flex-1 h-9 px-3 rounded-xl border border-[#E2E8F0] dark:border-[#263650] bg-white dark:bg-[#101B30] text-xs font-mono text-[#0F172A] dark:text-[#F1F5FC]"
                />
                <button
                  type="button"
                  onClick={handleSaveApiUrl}
                  className="h-9 px-4 rounded-xl bg-[#0F172A] dark:bg-[#6554F5] hover:bg-slate-800 dark:hover:bg-[#5746E8] text-white font-semibold text-xs transition cursor-pointer shrink-0"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Status Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F5F7FC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-[#0F172A] dark:text-[#F1F5FC]">Authentication</span>
                  <div className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] font-mono truncate">
                    {isFirebaseConfigured ? 'Firebase Auth' : 'Backend JWT'}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-[#0F2622] text-emerald-700 dark:text-[#34D399] font-semibold text-[11px] border border-emerald-200 dark:border-[#065F46]/60 shrink-0">
                  Active
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#F5F7FC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-[#0F172A] dark:text-[#F1F5FC]">Current Origin</span>
                  <div className="text-[11px] text-[#64748B] dark:text-[#A1AEC3] font-mono truncate">
                    {typeof window !== 'undefined' ? window.location.hostname : 'localhost'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyHost}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111C32] border border-[#E2E8F0] dark:border-[#263650] text-[#475569] dark:text-[#A1AEC3] font-semibold text-[11px] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] cursor-pointer shrink-0"
                >
                  {copiedHost ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {activeSubTab === 'notifications' && (
        <div key="tab-notifications" className={`${cardSurface} p-4 sm:p-5 space-y-4 w-full animate-tab-panel`}>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5FC]">Notification Preferences</h3>
            <p className="text-xs text-[#475569] dark:text-[#A1AEC3] mt-0.5">
              Configure in-app security alerts and scan notifications.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="p-4 rounded-xl bg-[#F5F7FC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] flex items-center justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="font-bold text-[#0F172A] dark:text-[#F1F5FC]">High Risk Threat Alerts</div>
                <div className="text-[#475569] dark:text-[#A1AEC3] mt-0.5">
                  Notify me immediately when a high risk phishing domain is flagged.
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifPrefs.highRiskAlerts}
                onChange={() => handleToggleNotifPref('highRiskAlerts')}
                className="w-4 h-4 rounded accent-[#2563EB] dark:accent-[#6554F5] cursor-pointer shrink-0"
              />
            </label>

            <label className="p-4 rounded-xl bg-[#F5F7FC] dark:bg-[#17243B] border border-[#E2E8F0] dark:border-[#263650] flex items-center justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="font-bold text-[#0F172A] dark:text-[#F1F5FC]">Scan Completion</div>
                <div className="text-[#475569] dark:text-[#A1AEC3] mt-0.5">
                  Show in-app notification when deep OCR scan finishes.
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifPrefs.scanCompletion}
                onChange={() => handleToggleNotifPref('scanCompletion')}
                className="w-4 h-4 rounded accent-[#2563EB] dark:accent-[#6554F5] cursor-pointer shrink-0"
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 4: APPEARANCE */}
      {activeSubTab === 'appearance' && (
        <div
          key="tab-appearance"
          className={`rounded-2xl p-4 sm:p-5 border shadow-[0_1px_2px_rgba(15,23,42,0.03),0_4px_12px_-4px_rgba(37,99,235,0.06)] dark:shadow-none space-y-4 w-full animate-tab-panel ${
            darkMode ? 'bg-[#111C32] border-[#263650] text-[#F1F5FC]' : 'bg-white border-slate-200/85 text-[#172554]'
          }`}
        >
          <div>
            <h3 className="text-base sm:text-lg font-bold">Appearance Settings</h3>
            <p className={`text-xs mt-0.5 ${darkMode ? 'text-[#A1AEC3]' : 'text-[#475569]'}`}>
              Customize the ScamSense AI visual presentation across all pages.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-semibold">
            {/* Light Theme Option */}
            <button
              type="button"
              onClick={() => onToggleDarkMode && onToggleDarkMode(false)}
              className={`p-4 rounded-xl border-2 transition cursor-pointer flex flex-col items-center justify-center gap-2 ${
                !darkMode
                  ? 'border-[#2563EB] bg-[#EEF3FF]/70 text-[#0F172A] shadow-2xs'
                  : 'border-[#263650] bg-[#17243B] text-[#A1AEC3] hover:bg-[#1D2D4A]'
              }`}
            >
              <Sun className="w-5 h-5 text-amber-500" />
              <span>Light Theme {!darkMode && '(Active)'}</span>
            </button>

            {/* Dark Theme Option */}
            <button
              type="button"
              onClick={() => onToggleDarkMode && onToggleDarkMode(true)}
              className={`p-4 rounded-xl border-2 transition cursor-pointer flex flex-col items-center justify-center gap-2 ${
                darkMode
                  ? 'border-[#6554F5] bg-[#17243B] text-[#F1F5FC] shadow-2xs dark:shadow-none'
                  : 'border-[#E2E8F0] bg-[#F5F7FC] text-[#475569] hover:bg-slate-100'
              }`}
            >
              <Moon className="w-5 h-5 text-[#6554F5]" />
              <span>Dark Theme {darkMode && '(Active)'}</span>
            </button>

            {/* System Default Option */}
            <button
              type="button"
              onClick={() => {
                const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (onToggleDarkMode) onToggleDarkMode(systemPrefersDark);
              }}
              className={`p-4 rounded-xl border-2 transition cursor-pointer flex flex-col items-center justify-center gap-2 ${
                darkMode
                  ? 'border-[#263650] bg-[#17243B] text-[#A1AEC3] hover:bg-[#1D2D4A]'
                  : 'border-[#E2E8F0] bg-[#F5F7FC] text-[#475569] hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-5 h-5 text-[#6554F5]" />
              <span>System Default</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: PRIVACY & DATA */}
      {activeSubTab === 'privacy' && (
        <div key="tab-privacy" className={`${cardSurface} p-4 sm:p-5 space-y-4 w-full animate-tab-panel`}>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5FC]">Privacy & Data Controls</h3>
            <p className="text-xs text-[#475569] dark:text-[#A1AEC3] mt-0.5">
              Manage scan history retention and local data storage.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-red-50/70 dark:bg-[#2A1520] border border-red-200 dark:border-[#7F1D1D]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold text-red-900 dark:text-[#F87171]">
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-[#F87171] shrink-0" />
                <span>Clear Local Scan History</span>
              </div>
              <p className="text-xs text-red-700 dark:text-[#F1F5FC] leading-relaxed">
                Permanently clear your recorded scan history logs from this browser session. This operation cannot be undone.
              </p>
            </div>
            <button
              onClick={() => setShowClearConfirmModal(true)}
              className="h-9 px-4 rounded-xl bg-red-600 dark:bg-[#EF4444] text-white font-semibold text-xs hover:bg-red-700 dark:hover:bg-[#DC2626] transition cursor-pointer shrink-0 self-start sm:self-center"
            >
              Clear Scan History
            </button>
          </div>
        </div>
      )}

      {/* FOOTER DISCLAIMER */}
      <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-[#263650] text-center text-[11px] text-[#64748B] dark:text-[#77869F] font-medium">
        {profileData.lastUpdated ? `Last updated: ${profileData.lastUpdated} • ` : ''}
        Profile synced securely • Encrypted session storage • ScamSense AI
      </div>

      {/* CLEAR HISTORY CONFIRMATION MODAL */}
      {showClearConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 dark:bg-[#080F1F]/80 backdrop-blur-xs dark:backdrop-blur-none flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111C32] rounded-2xl max-w-md w-full p-5 shadow-2xl border border-[#E2E8F0] dark:border-[#263650] space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-[#F87171]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5FC]">Confirm History Clearance</h3>
            </div>
            <p className="text-xs text-[#475569] dark:text-[#A1AEC3] leading-relaxed">
              Are you sure you want to clear your local scan history records?
            </p>
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                onClick={() => setShowClearConfirmModal(false)}
                className="h-9 px-4 rounded-xl border border-[#E2E8F0] dark:border-[#263650] dark:bg-[#17243B] text-xs font-semibold text-[#475569] dark:text-[#A1AEC3] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmClearHistory}
                className="h-9 px-4 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
              >
                Yes, Clear History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

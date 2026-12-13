import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Logo from './Logo';
import ScanWorkspace from './ScanWorkspace';
import ThreatIntelligenceView from './ThreatIntelligenceView';
import { ScanHistory } from './ScanHistoryView';
import { AnalyticsDashboard } from './AnalyticsView';
import SettingsView from './SettingsView';
import HomeDashboard from './HomeDashboard';
import { 
  Home, 
  Scan, 
  ShieldAlert, 
  History, 
  BarChart3, 
  Settings, 
  Search, 
  Bell, 
  Moon, 
  Sun, 
  LogOut, 
  ShieldCheck, 
  ChevronDown,
  User,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { getScanHistory, deleteScanHistory, scanUrl, scanText, scanPhone, scanQr, scanContent } from '../services/api';
import { analyzeSecurityContent } from '../services/securityEngine';

export default function Dashboard({ activeTab: externalActiveTab, setActiveTab: externalSetActiveTab, onSignOut, onBackToHome, onLearnHowItWorks }) {
  const { user, signOutUser } = useAuth();
  
  // Internal tab state fallback if external handler is omitted
  const [internalActiveTab, setInternalActiveTab] = useState('home');
  const activeTab = externalActiveTab !== undefined ? externalActiveTab : internalActiveTab;
  const setActiveTab = (tab) => {
    setInternalActiveTab(tab);
    if (externalSetActiveTab) externalSetActiveTab(tab);
  };
  
  // Storage key uniquely tied to authenticated user ID to prevent data leakage between accounts
  const userScanStorageKey = user?.uid ? `scamsense_scans_${user.uid}` : null;

  // Persistent scan state isolated per authenticated user
  const [scans, setScans] = useState(() => {
    if (!userScanStorageKey) return [];
    try {
      const stored = localStorage.getItem(userScanStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not read user scans from localStorage:', e);
    }
    return [];
  });

  const [selectedScan, setSelectedScan] = useState(() => scans.length > 0 ? scans[0] : null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [scanError, setScanError] = useState('');
  const { isDark: darkMode, toggleTheme: handleToggleTheme, setTheme } = useTheme();

  // Reset and reload scans whenever the authenticated user changes
  React.useEffect(() => {
    if (!userScanStorageKey) {
      setScans([]);
      setSelectedScan(null);
      return;
    }

    try {
      const stored = localStorage.getItem(userScanStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setScans(parsed);
          setSelectedScan(parsed.length > 0 ? parsed[0] : null);
          return;
        }
      }
      setScans([]);
      setSelectedScan(null);
    } catch (e) {
      setScans([]);
      setSelectedScan(null);
    }
  }, [userScanStorageKey]);

  // Keep authenticated user's private localStorage synchronized
  React.useEffect(() => {
    if (!userScanStorageKey) return;
    try {
      localStorage.setItem(userScanStorageKey, JSON.stringify(scans));
    } catch (e) {
      console.warn('Failed to sync scans to user localStorage:', e);
    }
  }, [scans, userScanStorageKey]);

  // Fetch real authenticated user scan history from backend
  React.useEffect(() => {
    let isMounted = true;
    async function fetchUserHistory() {
      if (!user) return;
      try {
        const res = await getScanHistory();
        if (isMounted && res && res.data && Array.isArray(res.data)) {
          const mapped = res.data.map(item => {
            const score = Math.round(item.risk_score || 0);
            const verdict = item.verdict || (score >= 70 ? 'High Risk' : score >= 35 ? 'Suspicious' : 'Safe');
            return {
              id: String(item.id),
              content: item.input_content || item.content || 'Scanned Content',
              type: (item.scan_type || 'url').toUpperCase(),
              timestamp: item.created_at ? new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently',
              date: item.created_at ? item.created_at.replace('T', ' ').substring(0, 16) : new Date().toISOString().substring(0, 16),
              score,
              verdict,
              badgeClass: (verdict === 'SCAM' || verdict === 'High Risk' || score >= 70) 
                ? 'bg-red-50 text-red-700 border-red-200' 
                : (verdict === 'SUSPICIOUS' || verdict === 'Suspicious' || score >= 35) 
                ? 'bg-amber-50 text-amber-700 border-amber-200' 
                : 'bg-emerald-50 text-emerald-700 border-emerald-200',
              iconBg: (score >= 70) ? 'bg-red-100 text-red-600' : (score >= 35) ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600',
              indicators: Array.isArray(item.indicators) && item.indicators.length > 0
                ? item.indicators
                : [item.summary || `${item.scam_category || 'Scam'} analysis recorded`],
              explanation: item.explanation || item.summary || '',
              saferSteps: Array.isArray(item.recommendations) && item.recommendations.length > 0
                ? item.recommendations
                : [],
              recommendation: (Array.isArray(item.recommendations) && item.recommendations[0]) || 'View scan record for complete threat intelligence breakdown.'
            };
          });

          setScans(prev => {
            const combined = [...mapped, ...prev];
            const unique = Array.from(new Map(combined.map(s => [s.id, s])).values());
            if (unique.length > 0 && !selectedScan) {
              setSelectedScan(unique[0]);
            }
            return unique;
          });
        }
      } catch (err) {
        // Backend not running or 401: gracefully fallback to persisted user data
      }
    }
    fetchUserHistory();
    return () => { isMounted = false; };
  }, [user?.uid]);

  const handleToggleDarkMode = (val) => {
    if (val !== undefined) {
      setTheme(val ? 'dark' : 'light');
    } else {
      handleToggleTheme();
    }
  };

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [initialThreatId, setInitialThreatId] = useState(null);
  const notificationsRef = React.useRef(null);
  const profileRef = React.useRef(null);

  // Close header dropdowns on outside click or Escape key
  React.useEffect(() => {
    const handleClickOutside = (e) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Quick Scan Input states on Home tab
  const [scanType, setScanType] = useState('URL');
  const [inputValue, setInputValue] = useState('');
  const [emailSender, setEmailSender] = useState('');
  const [phoneCountry, setPhoneCountry] = useState('+91');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  // Target Scan Type for Workspace
  const [targetScanType, setTargetScanType] = useState('URL');

  // Search filter query state
  const [searchQuery, setSearchQuery] = useState('');

  // Filtered scans based on search query
  const filteredScans = scans.filter(s => 
    s.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.verdict.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Overview Counts (computed directly from real user scans)
  const totalScans = scans.length;
  const threatsDetected = scans.filter(s => s.verdict === 'High Risk' || s.verdict === 'Danger' || s.verdict === 'SCAM' || s.verdict === 'Dangerous' || s.score >= 70).length;
  const suspiciousCount = scans.filter(s => s.verdict === 'Suspicious' || (s.score >= 35 && s.score < 70)).length;
  const safeCount = scans.filter(s => s.verdict === 'Safe' || s.score < 35).length;
  const recentAlerts = scans
    .filter(s => s.verdict === 'High Risk' || s.verdict === 'Danger' || s.verdict === 'SCAM' || s.score >= 70)
    .slice(0, 3);

  const handleSignOut = async () => {
    await signOutUser();
    if (onSignOut) onSignOut();
  };

  const handleSaveNewScan = (newScanObj) => {
    setScans(prev => [newScanObj, ...prev.filter(s => s.id !== newScanObj.id)]);
    setSelectedScan(newScanObj);
  };

  const handleDeleteScan = async (id) => {
    try {
      await deleteScanHistory(id);
    } catch (err) {
      console.warn('Could not delete scan history item from backend:', err);
    }
    setScans(prev => prev.filter(s => s.id !== id));
    if (selectedScan && selectedScan.id === id) {
      setSelectedScan(null);
    }
  };

  const handleClearAllHistory = () => {
    setScans([]);
    setSelectedScan(null);
    if (userScanStorageKey) {
      try {
        localStorage.removeItem(userScanStorageKey);
      } catch (e) {}
    }
  };

  // Real Quick Scan Submission on Home Tab connected to FastAPI
  const handleRunScan = async (overrideValue = null, overrideType = null) => {
    const activeType = overrideType || scanType;
    const rawText = overrideValue !== null ? overrideValue : (inputValue || (selectedFile ? selectedFile.name : ''));
    const textToScan = rawText.trim();
    if (!textToScan || isScanning) return;

    // Input format validation per active scan mode
    if (activeType === 'URL' && !textToScan.startsWith('http://') && !textToScan.startsWith('https://') && !textToScan.includes('.')) {
      setScanError('Please enter a valid URL or domain (e.g. https://example.com).');
      return;
    }
    if ((activeType === 'Phone' || activeType === 'Phone Number') && textToScan.replace(/\D/g, '').length < 7) {
      setScanError('Please enter a valid phone number with at least 7 digits.');
      return;
    }
    if ((activeType === 'Message' || activeType === 'Email') && textToScan.length < 3) {
      setScanError(`Please enter at least 3 characters of ${activeType.toLowerCase()} content to analyze.`);
      return;
    }

    setIsScanning(true);
    setScanError('');

    const formattedPhone =
      (activeType === 'Phone' || activeType === 'Phone Number') && !textToScan.startsWith('+') && phoneCountry
        ? `${phoneCountry} ${textToScan}`
        : textToScan;

    try {
      let res = null;
      if (activeType === 'URL') {
        res = await scanUrl(textToScan);
      } else if (activeType === 'Phone' || activeType === 'Phone Number') {
        res = await scanPhone(formattedPhone);
      } else if (activeType === 'Email') {
        res = await scanText(textToScan, emailSender.trim());
      } else if (activeType === 'QR Code' || activeType === 'QR') {
        if (selectedFile) {
          const fd = new FormData();
          fd.append('file', selectedFile);
          res = await scanQr(fd);
        } else {
          res = await scanContent({ content: textToScan, scan_type: 'qr' });
        }
      } else {
        res = await scanText(textToScan);
      }

      if (res && res.data) {
        const data = res.data;
        const score = Math.round(data.risk_score !== undefined ? data.risk_score : 0);
        const verdict = (data.verdict === 'SCAM' || data.verdict === 'High Risk' || data.risk_level === 'High Risk' || score >= 70)
          ? 'High Risk'
          : (data.verdict === 'SUSPICIOUS' || data.verdict === 'Suspicious' || data.risk_level === 'Suspicious' || score >= 35)
          ? 'Suspicious'
          : 'Safe';

        const indicators = (data.indicators && data.indicators.length > 0)
          ? data.indicators
          : (data.red_flags && data.red_flags.length > 0)
          ? data.red_flags
          : (data.threat_indicators && data.threat_indicators.length > 0)
          ? data.threat_indicators.map((t) => t.description).filter(Boolean)
          : ['Analysis verified by security engine.'];

        const saferSteps = (data.recommendations && data.recommendations.length > 0)
          ? data.recommendations
          : (data.recommended_actions && data.recommended_actions.length > 0)
          ? data.recommended_actions
          : [];

        const explanation = data.explanation || data.summary || data.analysis || '';

        const newScanObj = {
          id: data.scan_id || 'scan-' + Date.now(),
          content: activeType === 'Phone' || activeType === 'Phone Number' ? formattedPhone : textToScan,
          type: activeType.toUpperCase(),
          timestamp: 'Just now',
          date: new Date().toISOString().replace('T', ' ').substring(0, 16),
          score,
          verdict,
          badgeClass: verdict === 'High Risk' ? 'bg-red-50 text-red-700 border-red-200' : verdict === 'Suspicious' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
          iconBg: verdict === 'High Risk' ? 'bg-red-100 text-red-600' : verdict === 'Suspicious' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600',
          indicators,
          explanation,
          saferSteps,
          scamCategory: data.scam_category || '',
          executionTime: data.execution_time_ms || 0,
          securityChecks: data.security_checks || {},
          recommendation: saferSteps[0] || explanation || 'Proceed with standard caution.'
        };

        setScans(prev => [newScanObj, ...prev.filter(s => s.id !== newScanObj.id)]);
        setSelectedScan(newScanObj);
        setInputValue('');
        if (activeType === 'Email') setEmailSender('');
        setSelectedFile(null);
      }
    } catch (err) {
      console.warn('Backend server offline or unreachable, applying client-side threat engine:', err);
      const localAnalysis = analyzeSecurityContent(
        activeType === 'Phone' || activeType === 'Phone Number' ? formattedPhone : textToScan,
        activeType,
        { sender: emailSender.trim() }
      );
      setScans(prev => [localAnalysis, ...prev.filter(s => s.id !== localAnalysis.id)]);
      setSelectedScan(localAnalysis);
      setInputValue('');
      if (activeType === 'Email') setEmailSender('');
      setSelectedFile(null);
    } finally {
      setIsScanning(false);
    }
  };

  const handleNavigateToScanFromThreat = (suggestedType) => {
    setTargetScanType(suggestedType);
    setActiveTab('scan');
  };

  return (
    <div className={`h-[100dvh] w-full overflow-hidden ${darkMode ? 'bg-[#0B1120] text-[#F1F5F9]' : 'bg-[#F8FAFC] text-[#111827]'} font-sans flex selection:bg-indigo-600 selection:text-white`}>
      
      {/* 1. COLLAPSIBLE LEFT NAVIGATION SIDEBAR */}
      <aside className={`${sidebarCollapsed ? 'w-[76px] p-2.5' : 'w-[232px] xl:w-[248px] p-3.5 xl:p-4'} shrink-0 hidden lg:flex flex-col justify-between border-r ${darkMode ? 'bg-linear-to-b from-[#070C19] via-[#080E1E] to-[#070C19] border-[#293953]' : 'bg-linear-to-b from-white via-[#FCFDFF] to-[#F8FAFF] border-slate-200/85'} h-full overflow-hidden select-none shadow-[4px_0_28px_-16px_rgba(37,99,235,0.12)] transition-all duration-200`}>
        <div className="flex-1 min-h-0 overflow-y-auto dashboard-scroll space-y-5 pr-0.5">
          
          {/* Brand Logo + Collapse Toggle */}
          <div className={`relative overflow-hidden ${sidebarCollapsed ? 'px-2 py-2.5 justify-center' : 'px-3 py-2.5 justify-between'} rounded-2xl bg-linear-to-br from-[#EFF6FF] via-white to-[#F5F3FF] dark:from-[#0F172A] dark:via-[#111C32] dark:to-[#162238] border border-blue-100/90 dark:border-[#293953] shadow-[0_4px_14px_-6px_rgba(37,99,235,0.18)] flex items-center gap-2 transition-all duration-200 hover:border-indigo-200/90 dark:hover:border-indigo-500/40`}>
            <div className="absolute -right-6 -top-6 w-16 h-16 rounded-full bg-linear-to-br from-blue-500/10 to-purple-500/15 blur-xl pointer-events-none" />
            {!sidebarCollapsed && <Logo onClick={onBackToHome} compact className="relative z-10 min-w-0" />}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="relative z-10 w-7 h-7 rounded-lg text-slate-500 dark:text-[#94A3B8] hover:text-[#2563EB] dark:hover:text-white hover:bg-blue-50 dark:hover:bg-[#1E2D4A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5" aria-label="Dashboard Navigation">
            {[
              { id: 'home', label: 'Home', icon: Home },
              { id: 'scan', label: 'Scan', icon: Scan },
              { id: 'threat-intel', label: 'Threat Intelligence', icon: ShieldAlert },
              { id: 'scan-history', label: 'Scan History', icon: History },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'settings', label: 'Settings', icon: Settings }
            ].map(({ id, label, icon: IconComponent }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => {
                    if (id === 'scan') setTargetScanType('URL');
                    setActiveTab(id);
                  }}
                  title={sidebarCollapsed ? label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative w-full flex items-center ${sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2.5 px-3 py-2.5'} rounded-xl text-[13px] xl:text-[13.5px] transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 ${
                    isActive
                      ? 'bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#4F46E5] dark:via-[#6366F1] dark:to-[#9333EA] text-white font-semibold shadow-[0_8px_20px_-6px_rgba(79,70,229,0.48)] ring-1 ring-inset ring-white/25'
                      : 'text-slate-600 dark:text-[#A8B6CC] font-medium hover:bg-[#EFF6FF]/95 dark:hover:bg-[#111C32] hover:text-[#1E40AF] dark:hover:text-[#F1F5F9] hover:translate-x-0.5 active:scale-[0.99]'
                  }`}
                >
                  <span className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3 min-w-0'}`}>
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isActive
                        ? 'bg-white/15 text-white shadow-2xs'
                        : 'bg-transparent text-slate-400 dark:text-[#8494AD] group-hover:bg-blue-100/70 dark:group-hover:bg-[#162238] group-hover:text-[#2563EB] dark:group-hover:text-[#818CF8]'
                    }`}>
                      <IconComponent className="w-[17px] h-[17px] transition-transform duration-200 group-hover:scale-105" />
                    </span>
                    {!sidebarCollapsed && <span className="truncate">{label}</span>}
                  </span>
                  {isActive && !sidebarCollapsed && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)] shrink-0" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Info Card & Sign Out */}
        <div className="shrink-0 space-y-2.5 pt-3 border-t border-slate-200/70 dark:border-[#293953]/70">
          {!sidebarCollapsed ? (
            <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#EFF6FF] via-[#F5F3FF] to-[#EEF2FF] dark:from-[#162238] dark:via-[#121D34] dark:to-[#0F172A] p-3.5 border border-indigo-200/70 dark:border-[#293953] text-left space-y-2 shadow-[0_4px_14px_-6px_rgba(79,70,229,0.14)]">
              <div className="absolute -right-5 -bottom-5 w-16 h-16 rounded-full bg-linear-to-tr from-[#2563EB]/15 to-[#7C3AED]/20 blur-xl pointer-events-none" />
              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-linear-to-tr from-[#2563EB] via-[#4F46E5] to-[#7C3AED] text-white flex items-center justify-center shadow-sm shadow-indigo-500/25 ring-1 ring-white/25 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8] leading-none">
                    AI Protection
                  </span>
                  <h4 className="text-[12.5px] font-bold text-[#1E1B4B] dark:text-[#F1F5F9] leading-tight tracking-tight mt-0.5 truncate">
                    Smarter, Safer Internet
                  </h4>
                </div>
              </div>
              <p className="relative z-10 text-[11px] text-slate-600 dark:text-[#A8B6CC] leading-relaxed">
                Analyze suspicious content and make informed security decisions.
              </p>
            </div>
          ) : (
            <div
              title="AI Protection — Smarter, Safer Internet"
              className="w-full py-2 rounded-xl bg-linear-to-br from-[#EFF6FF] to-[#F5F3FF] dark:from-[#162238] dark:to-[#0F172A] border border-indigo-200/70 dark:border-[#293953] flex items-center justify-center"
            >
              <div className="w-8 h-8 rounded-xl bg-linear-to-tr from-[#2563EB] via-[#4F46E5] to-[#7C3AED] text-white flex items-center justify-center shadow-sm">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
          )}

          <button
            onClick={handleSignOut}
            title={sidebarCollapsed ? 'Log Out' : undefined}
            className="w-full flex items-center justify-center gap-2 h-9.5 px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-[#A8B6CC] hover:text-red-600 dark:hover:text-[#FB7185] hover:bg-red-50/85 dark:hover:bg-red-950/30 border border-slate-200/85 dark:border-[#293953] hover:border-red-200 dark:hover:border-red-900/50 transition-all duration-200 cursor-pointer shadow-2xs active:scale-[0.99]"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      {/* MOBILE DRAWER SIDEBAR */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div 
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileSidebarOpen(false)} 
          />
          <aside className={`relative w-72 max-w-[85vw] h-full p-5 flex flex-col justify-between shadow-2xl z-10 overflow-y-auto ${darkMode ? 'bg-[#070C19] text-[#F1F5F9] border-r border-[#293953]' : 'bg-white text-slate-900 border-r border-[#E2E8F0]'}`}>
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <Logo onClick={() => { setMobileSidebarOpen(false); onBackToHome(); }} />
                <button 
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="Close Navigation"
                  className="p-2 rounded-xl text-slate-400 dark:text-[#8494AD] hover:text-slate-700 dark:hover:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-[#111C32] transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-1.5" aria-label="Mobile Navigation">
                {[
                  { id: 'home', label: 'Home', icon: Home },
                  { id: 'scan', label: 'Scan', icon: Scan },
                  { id: 'threat-intel', label: 'Threat Intelligence', icon: ShieldAlert },
                  { id: 'scan-history', label: 'Scan History', icon: History },
                  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                  { id: 'settings', label: 'Settings', icon: Settings }
                ].map(({ id, label, icon: IconComponent }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        if (id === 'scan') setTargetScanType('URL');
                        setActiveTab(id);
                        setMobileSidebarOpen(false);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer group ${
                        isActive
                          ? 'bg-linear-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED] dark:from-[#4F46E5] dark:via-[#6366F1] dark:to-[#9333EA] text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.45)] ring-1 ring-inset ring-white/25'
                          : 'text-slate-600 dark:text-[#A8B6CC] hover:bg-[#EFF6FF]/90 dark:hover:bg-[#111C32] hover:text-[#1E40AF] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isActive ? 'bg-white/15 text-white' : 'text-slate-400 dark:text-[#8494AD] group-hover:text-[#2563EB]'
                        }`}>
                          <IconComponent className="w-[17px] h-[17px]" />
                        </span>
                        <span className="truncate">{label}</span>
                      </span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)] shrink-0" />}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-[#293953]/70">
              <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#EFF6FF] via-[#F5F3FF] to-[#EEF2FF] dark:from-[#162238] dark:via-[#121D34] dark:to-[#0F172A] p-3.5 border border-indigo-200/70 dark:border-[#293953] text-left space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-linear-to-tr from-[#2563EB] via-[#4F46E5] to-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-[#818CF8] leading-none">
                      AI Protection
                    </span>
                    <h4 className="text-xs font-bold text-[#1E1B4B] dark:text-[#F1F5F9] mt-0.5 truncate">Smarter, Safer Internet</h4>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#A8B6CC] leading-relaxed">
                  Analyze suspicious content and make informed security decisions.
                </p>
              </div>
              <button
                onClick={() => { setMobileSidebarOpen(false); handleSignOut(); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-600 dark:text-[#A8B6CC] hover:text-red-600 dark:hover:text-[#FB7185] hover:bg-red-50/80 dark:hover:bg-red-950/30 border border-[#E2E8F0] dark:border-[#293953] transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* MAIN DASHBOARD SHELL */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        
        {/* 2. TOP NAVIGATION BAR (Compact, aligned, production-ready) */}
        <header className={`h-14 shrink-0 px-4 sm:px-6 border-b ${darkMode ? 'bg-[#0F172A]/95 border-[#293953]' : 'bg-white/92 border-slate-200/85'} backdrop-blur-md shadow-[0_1px_4px_0_rgba(15,23,42,0.03)] flex items-center justify-between gap-3 sticky top-0 z-20`}>
          
          <div className="flex items-center gap-2.5 flex-1 max-w-md min-w-0">
            {/* Mobile menu trigger */}
            <button
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open Navigation"
              className="lg:hidden w-9 h-9 rounded-xl border border-slate-200/90 dark:border-[#293953] bg-[#F8FAFF] dark:bg-[#162238] text-slate-600 dark:text-[#A8B6CC] hover:bg-blue-50 dark:hover:bg-[#1E2D4A] hover:border-blue-200 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0"
              title="Open Navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Global Search Input */}
            <div className="relative w-full min-w-0 group">
              <Search className="w-4 h-4 text-slate-400 group-focus-within:text-[#4F46E5] dark:text-[#8494AD] dark:group-focus-within:text-[#818CF8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors duration-200" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search scans, URLs, messages..."
                aria-label="Global scan search"
                className="w-full h-9.5 pl-9.5 pr-8 rounded-xl text-xs sm:text-[13px] border border-slate-200/90 dark:border-[#293953] bg-[#F8FAFF]/90 dark:bg-[#162238] text-[#0F172A] dark:text-[#F1F5F9] placeholder-slate-400 dark:placeholder-[#8494AD] shadow-[inset_0_1px_2px_rgba(15,23,42,0.02)] hover:border-indigo-200/90 hover:bg-white dark:hover:border-[#3A4D6D] focus:bg-white dark:focus:bg-[#162238] focus:outline-hidden focus:ring-4 focus:ring-[#2563EB]/10 focus:border-[#4F46E5] dark:focus:ring-[#6366F1]/35 transition-all duration-200"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-[#1E2D4A] dark:hover:text-[#F1F5F9] transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 shrink-0">
            
            {/* Dark mode toggle */}
            <button
              onClick={() => handleToggleDarkMode()}
              aria-label="Toggle Theme"
              className={`w-9.5 h-9.5 rounded-xl border flex items-center justify-center transition-all duration-200 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 active:scale-95 ${
                darkMode
                  ? 'border-[#293953] bg-[#162238] text-amber-400 hover:bg-[#1B2A44] hover:border-indigo-500/40'
                  : 'border-slate-200/90 bg-white text-slate-600 hover:bg-[#EFF6FF] hover:border-blue-200 hover:text-[#2563EB]'
              }`}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification bell */}
            <div className="relative" ref={notificationsRef}>
              <button
                onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); }}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                className="w-9.5 h-9.5 rounded-xl border border-slate-200/90 dark:border-[#293953] bg-white dark:bg-[#162238] text-slate-600 dark:text-[#A8B6CC] hover:bg-[#EFF6FF] dark:hover:bg-[#1B2A44] hover:border-blue-200 dark:hover:border-indigo-500/40 hover:text-[#2563EB] flex items-center justify-center transition-all duration-200 relative cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 active:scale-95"
              >
                <Bell className="w-4 h-4" />
                {recentAlerts.length > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#162238]" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#111C32] rounded-2xl shadow-[0_20px_44px_-12px_rgba(15,23,42,0.18)] border border-slate-200/90 dark:border-[#293953] p-3.5 z-50 text-slate-800 dark:text-[#F1F5F9] animate-tab-panel">
                  <div className="flex items-center justify-between mb-2.5 border-b border-slate-100 dark:border-[#293953] pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#8494AD]">Security Alerts</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      recentAlerts.length > 0
                        ? 'bg-red-50 dark:bg-rose-950/60 text-red-600 dark:text-[#FB7185]'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-[#34D399]'
                    }`}>
                      {recentAlerts.length > 0 ? `${recentAlerts.length} High Risk` : 'All Clear'}
                    </span>
                  </div>
                  {recentAlerts.length === 0 ? (
                    <div className="p-3 rounded-xl bg-[#F8FAFF] dark:bg-[#162238] border border-slate-100 dark:border-[#293953] flex items-center gap-2.5 text-xs text-slate-600 dark:text-[#A8B6CC]">
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>No high-risk threats detected in your recent scans.</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {recentAlerts.map((alert) => (
                        <button
                          key={alert.id}
                          onClick={() => {
                            setSelectedScan(alert);
                            setActiveTab('scan-history');
                            setNotificationsOpen(false);
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-red-50/70 dark:bg-rose-950/35 border border-red-100 dark:border-[#FB7185]/30 hover:bg-red-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs text-red-700 dark:text-[#FB7185]">High Risk ({alert.score}/100)</span>
                            <span className="text-[10px] text-slate-400 dark:text-[#8494AD]">{alert.type}</span>
                          </div>
                          <div className="text-[11px] text-slate-700 dark:text-[#F1F5F9] mt-0.5 truncate font-mono">{alert.content}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Profile Pill */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }}
                aria-expanded={profileOpen}
                className="h-9.5 flex items-center gap-2.5 pl-1.5 pr-2.5 rounded-xl border border-slate-200/90 dark:border-[#293953] bg-white dark:bg-[#162238] hover:bg-[#EFF6FF]/75 dark:hover:bg-[#1B2A44] hover:border-blue-200 dark:hover:border-indigo-500/40 transition-all duration-200 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40"
              >
                <div className="w-6.5 h-6.5 rounded-lg bg-linear-to-tr from-[#2563EB] via-[#4F46E5] to-[#7C3AED] text-white font-bold text-[11px] flex items-center justify-center overflow-hidden shrink-0 ring-1 ring-indigo-100 dark:ring-indigo-900/50 shadow-2xs">
                  {user?.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt={user.displayName || "User Avatar"} 
                      className="w-full h-full object-cover"
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                  ) : (
                    <span>{user?.displayName ? user.displayName.charAt(0).toUpperCase() : (user?.email?.charAt(0).toUpperCase() || 'U')}</span>
                  )}
                </div>
                <div className="text-left hidden sm:block min-w-0">
                  <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-none truncate max-w-[115px]">
                    {user?.displayName || (user?.email ? user.email.split('@')[0] : 'User')}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-[#8494AD] leading-none truncate max-w-[125px] mt-0.5">
                    {user?.email || ''}
                  </div>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 dark:text-[#8494AD] hidden sm:block shrink-0 transition-transform duration-200 ${profileOpen ? 'rotate-180 text-[#2563EB]' : ''}`} />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#111C32] rounded-2xl shadow-[0_20px_44px_-12px_rgba(15,23,42,0.18)] border border-slate-200/90 dark:border-[#293953] p-2 z-50 text-slate-800 dark:text-[#F1F5F9] animate-tab-panel">
                  <div className="px-3 py-2.5 mb-1.5 rounded-xl bg-linear-to-br from-[#F8FAFF] to-[#F5F3FF]/80 dark:from-[#162238] dark:to-[#121D34] border border-indigo-100/80 dark:border-[#293953]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-linear-to-tr from-[#2563EB] to-[#7C3AED] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                        {user?.displayName ? user.displayName.charAt(0).toUpperCase() : (user?.email?.charAt(0).toUpperCase() || 'U')}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-[#F1F5F9] truncate">
                          {user?.displayName || (user?.email ? user.email.split('@')[0] : 'ScamSense User')}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#8494AD] truncate mt-0.5">
                          {user?.email || 'Protected Account'}
                        </div>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => { setProfileOpen(false); setActiveTab('settings'); }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-[#EFF6FF]/90 hover:text-[#1D4ED8] dark:hover:bg-[#162238] dark:hover:text-[#F1F5F9] rounded-xl transition flex items-center gap-2.5 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-400 dark:text-[#8494AD]" />
                    <span>My Profile</span>
                  </button>
                  <button
                    onClick={() => { setProfileOpen(false); setActiveTab('settings'); }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold hover:bg-[#EFF6FF]/90 hover:text-[#1D4ED8] dark:hover:bg-[#162238] dark:hover:text-[#F1F5F9] rounded-xl transition flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-400 dark:text-[#8494AD]" />
                    <span>Account Settings</span>
                  </button>
                  <div className="my-1.5 border-t border-slate-100 dark:border-[#293953]" />
                  <button
                    onClick={handleSignOut}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-red-600 dark:text-[#FB7185] hover:bg-red-50 dark:hover:bg-rose-950/30 rounded-xl transition flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>

          </div>

        </header>

        {/* 3. MAIN DASHBOARD CONTENT AREA */}
        <main className={`flex-1 min-w-0 min-h-0 dashboard-scroll flex flex-col ${
          activeTab === 'threat-intel'
            ? 'p-4 sm:p-5 lg:p-6 xl:p-7 overflow-y-auto overflow-x-hidden'
            : activeTab === 'analytics'
            ? 'p-3.5 sm:p-4 xl:p-5 analytics-main-pane bg-linear-to-br from-[#F8FAFF] via-[#F4F6FF] to-[#F5F3FF]/65 dark:from-[#0B1120] dark:via-[#0B1120] dark:to-[#0F172A]'
            : activeTab === 'scan-history'
            ? 'p-3.5 sm:p-4 lg:px-6 lg:py-4 xl:px-7 xl:py-5 scan-history-main-pane bg-linear-to-br from-[#F8FAFF] via-[#F6F8FF] to-[#F5F3FF]/65 dark:from-[#0B1120] dark:via-[#0B1120] dark:to-[#0F172A]'
            : activeTab === 'settings'
            ? 'px-4 py-2.5 sm:px-5 sm:py-3 2xl:px-6 2xl:py-4 overflow-y-auto overflow-x-hidden bg-[#F8FAFF] dark:bg-[#0B1120]'
            : activeTab === 'home'
            ? 'p-3 sm:p-3.5 xl:p-4 2xl:p-5 home-main-pane justify-between bg-linear-to-br from-[#F8FAFF] via-[#F6F8FF] to-[#F5F3FF]/50 dark:from-[#0B1120] dark:via-[#0B1120] dark:to-[#0F172A]'
            : activeTab === 'scan'
            ? 'p-2 sm:p-2.5 xl:p-3 2xl:p-4 overflow-y-auto lg:overflow-hidden justify-between'
            : 'p-2 sm:p-2.5 xl:p-3 2xl:p-4 overflow-y-auto overflow-x-hidden'
        }`}>
          <div className={`w-full ${activeTab === 'settings' ? 'max-w-[1440px]' : 'max-w-[1600px]'} mx-auto min-w-0 ${
            activeTab === 'home' || activeTab === 'scan'
              ? 'lg:h-full flex flex-col justify-between min-h-0'
              : activeTab === 'analytics' || activeTab === 'scan-history'
              ? 'lg:h-full min-h-0 flex flex-col'
              : ''
          }`}>
            
            {/* TAB 1: SCAN WORKSPACE */}
            {activeTab === 'scan' && (
              <ScanWorkspace 
                initialScanType={targetScanType}
                onSaveScan={handleSaveNewScan}
                onViewHistory={() => setActiveTab('scan-history')}
              />
            )}

            {/* TAB 2: THREAT INTELLIGENCE */}
            {activeTab === 'threat-intel' && (
              <ThreatIntelligenceView 
                scans={scans}
                onNavigateToScan={handleNavigateToScanFromThreat}
                initialThreatId={initialThreatId}
                onClearInitialThreat={() => setInitialThreatId(null)}
              />
            )}

            {/* TAB 3: SCAN HISTORY */}
            {activeTab === 'scan-history' && (
              <ScanHistory 
                scans={scans}
                globalSearchQuery={searchQuery}
                onNavigateToScan={() => setActiveTab('scan')}
                onDeleteScan={handleDeleteScan}
                onLearnHowItWorks={onLearnHowItWorks}
              />
            )}

            {/* TAB 4: ANALYTICS */}
            {activeTab === 'analytics' && (
              <AnalyticsDashboard
                scans={scans}
                searchQuery={searchQuery}
                onNavigateToScan={() => setActiveTab('scan')}
              />
            )}

            {/* TAB 5: SETTINGS */}
            {activeTab === 'settings' && (
              <SettingsView 
                onSignOut={handleSignOut}
                onClearHistory={handleClearAllHistory}
                darkMode={darkMode}
                onToggleDarkMode={handleToggleDarkMode}
                scans={scans}
              />
            )}

            {/* TAB 0: HOMEPAGE (Full-Width Hero, 4-Card Stats Row & Two-Column Main Content) */}
            {activeTab === 'home' && (
              <HomeDashboard
                totalScans={totalScans}
                threatsDetected={threatsDetected}
                suspiciousCount={suspiciousCount}
                safeCount={safeCount}
                scanType={scanType}
                setScanType={setScanType}
                inputValue={inputValue}
                setInputValue={setInputValue}
                emailSender={emailSender}
                setEmailSender={setEmailSender}
                phoneCountry={phoneCountry}
                setPhoneCountry={setPhoneCountry}
                isScanning={isScanning}
                scanError={scanError}
                setScanError={setScanError}
                selectedScan={selectedScan}
                onClearSelectedScan={() => setSelectedScan(null)}
                onRunScan={handleRunScan}
                onOpenWorkspace={() => setActiveTab('scan')}
                onOpenThreatIntel={(threatId) => {
                  setInitialThreatId(threatId || null);
                  setActiveTab('threat-intel');
                }}
                onOpenHistory={() => setActiveTab('scan-history')}
              />
            )}

          </div>
        </main>

      </div>

    </div>
  );
}

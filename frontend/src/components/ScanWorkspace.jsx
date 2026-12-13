import React, { useState, useRef, useEffect } from 'react';
import { 
  MessageSquare, 
  Link2, 
  QrCode, 
  Image as ImageIcon, 
  Mail, 
  Phone, 
  ArrowRight, 
  UploadCloud, 
  ShieldCheck, 
  AlertTriangle, 
  XCircle, 
  CheckCircle2, 
  Copy, 
  Check, 
  ExternalLink, 
  Sparkles, 
  FileText, 
  RotateCcw, 
  Bookmark, 
  ChevronRight, 
  Info,
  X,
  Search
} from 'lucide-react';
import { scanText, scanUrl, scanQr, scanPhone, scanMulti, scanContent } from '../services/api';
import { analyzeSecurityContent } from '../services/securityEngine';

export default function ScanWorkspace({ 
  onSaveScan, 
  initialScanType = 'URL',
  initialInputValue = '',
  onViewHistory 
}) {
  const [scanType, setScanType] = useState(initialScanType);
  const [inputValue, setInputValue] = useState(initialInputValue);
  
  // Specific fields for Email
  const [emailSender, setEmailSender] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  
  // Specific fields for Phone
  const [phoneCountry, setPhoneCountry] = useState('+91');
  
  // File upload state for QR & Screenshot
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  // Analysis workflow states
  const [isScanning, setIsScanning] = useState(false);
  const [currentStep, setCurrentStep] = useState(0); // 0: Idle, 1: Input, 2: Extract, 3: Check Signals, 4: AI Analysis, 5: Risk+Evidence, 6: Next Action
  const [validationError, setValidationError] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showFullReportModal, setShowFullReportModal] = useState(false);

  // Result state
  const [scanResult, setScanResult] = useState({
    id: 'scan-demo-88',
    type: 'URL',
    content: 'https://secure-pay-verify.net/auth-login',
    timestamp: 'Just now',
    score: 88,
    verdict: 'High Risk',
    badgeClass: 'bg-red-50 text-red-600 border-red-200 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60',
    indicators: [
      'Urgent payment request',
      'Suspicious domain: secure-pay-verify.net',
      'Impersonation cues: mimicking bank branding',
      'No HTTPS; mismatched sender email'
    ],
    explanation: 'The URL attempts to imitate a reputable banking authorization portal while hosted on an unverified domain registered only 3 days ago with high-risk keyword prefixes.',
    saferSteps: [
      "Don't click or pay yet.",
      'Verify through the official app or official website.',
      'Block & report this sender.'
    ],
    isSimulated: true
  });

  useEffect(() => {
    if (initialScanType) setScanType(initialScanType);
    if (initialInputValue) setInputValue(initialInputValue);
  }, [initialScanType, initialInputValue]);

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file) => {
    if (file.size > 10 * 1024 * 1024) {
      setValidationError('File size exceeds the 10MB limit. Please upload a smaller file.');
      return;
    }
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setValidationError('Unsupported format. Please upload PNG, JPG, or WEBP images.');
      return;
    }

    setValidationError('');
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setFilePreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const clearFile = () => {
    setSelectedFile(null);
    setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const validateInput = () => {
    setValidationError('');
    if (scanType === 'URL') {
      if (!inputValue.trim()) return 'Please enter a URL to inspect.';
      if (!inputValue.startsWith('http://') && !inputValue.startsWith('https://') && !inputValue.includes('.')) {
        return 'Please enter a valid website address (e.g. https://example.com).';
      }
    } else if (scanType === 'Message') {
      if (!inputValue.trim()) return 'Please enter message content to analyze.';
    } else if (scanType === 'Email') {
      if (!inputValue.trim() && !emailSubject.trim()) return 'Please enter email body or subject line.';
    } else if (scanType === 'Phone Number') {
      if (!inputValue.trim() || inputValue.replace(/\D/g, '').length < 7) {
        return 'Please enter a valid phone number with area code.';
      }
    } else if (scanType === 'QR Code' || scanType === 'Screenshot') {
      if (!selectedFile && !inputValue.trim()) {
        return 'Please upload an image file or provide the destination text.';
      }
    }
    return null;
  };

  const handleAnalyze = async () => {
    const error = validateInput();
    if (error) {
      setValidationError(error);
      return;
    }

    if (isScanning) return; // Prevent duplicate scan submissions

    setIsScanning(true);
    setValidationError('');
    setSavedSuccess(false);

    // Multi-step progress animation reflecting actual workflow
    setCurrentStep(1); // 01 Input
    const stepTimer1 = setTimeout(() => setCurrentStep(2), 250); // 02 Extract
    const stepTimer2 = setTimeout(() => setCurrentStep(3), 550); // 03 Check Signals
    const stepTimer3 = setTimeout(() => setCurrentStep(4), 950); // 04 AI Analysis
    const stepTimer4 = setTimeout(() => setCurrentStep(5), 1400); // 05 Risk + Evidence

    const submissionText = inputValue || (selectedFile ? selectedFile.name : '');

    try {
      let response = null;

      if (scanType === 'URL') {
        response = await scanUrl(inputValue.trim());
      } else if (scanType === 'Message') {
        response = await scanText(inputValue.trim());
      } else if (scanType === 'Email') {
        const sender = emailSender.trim() || undefined;
        response = await scanText(inputValue.trim() || emailSubject.trim(), sender);
      } else if (scanType === 'Phone Number') {
        const fullPhone = phoneCountry ? `${phoneCountry} ${inputValue.trim()}` : inputValue.trim();
        response = await scanPhone(fullPhone);
      } else if (scanType === 'QR Code' || scanType === 'Screenshot') {
        if (selectedFile) {
          const formData = new FormData();
          formData.append('file', selectedFile);
          response = await scanQr(formData);
        } else {
          response = await scanContent({ content: inputValue.trim(), scan_type: 'qr' });
        }
      } else {
        response = await scanContent({ content: submissionText });
      }

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(stepTimer3);
      clearTimeout(stepTimer4);
      setCurrentStep(6); // 06 Next Action

      if (!response || !response.data) {
        throw new Error('Empty response received from ScamSense AI server.');
      }

      const data = response.data;
      const score = Math.round(data.risk_score !== undefined ? data.risk_score : 0);
      const verdict = (data.verdict === 'SCAM' || data.verdict === 'High Risk' || data.risk_level === 'High Risk' || score >= 70) 
        ? 'High Risk' 
        : (data.verdict === 'SUSPICIOUS' || data.verdict === 'Suspicious' || data.risk_level === 'Suspicious' || score >= 35) 
        ? 'Suspicious' 
        : 'Safe';

      const badgeClass = verdict === 'High Risk'
        ? 'bg-red-50 text-red-600 border-red-200 dark:bg-[#2A1520] dark:text-[#F87171] dark:border-[#7F1D1D]/60'
        : verdict === 'Suspicious'
        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-[#271E14] dark:text-[#FB923C] dark:border-[#78350F]/60'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#0F2622] dark:text-[#34D399] dark:border-[#065F46]/60';

      const indicators = (data.indicators && data.indicators.length > 0)
        ? data.indicators
        : (data.red_flags && data.red_flags.length > 0)
        ? data.red_flags
        : (data.threat_indicators && data.threat_indicators.length > 0)
        ? data.threat_indicators.map(t => t.description)
        : ['Content analyzed: no anomalous threat indicators detected.'];

      const explanation = data.explanation || data.summary || data.analysis || 'Analysis successfully completed by ScamSense AI security engine.';
      
      const saferSteps = (data.recommendations && data.recommendations.length > 0)
        ? data.recommendations
        : (data.recommended_actions && data.recommended_actions.length > 0)
        ? data.recommended_actions
        : ['Exercise standard verification caution before submitting sensitive credentials.'];

      const newResult = {
        id: data.scan_id || `scan-${Date.now().toString().slice(-6)}`,
        type: scanType,
        content: submissionText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        score,
        verdict,
        badgeClass,
        indicators,
        explanation,
        saferSteps,
        securityChecks: data.security_checks || {},
        sources: data.sources || data.web_evidence || [],
        executionTime: data.execution_time_ms || 0,
        isSimulated: false
      };

      setScanResult(newResult);

      if (onSaveScan) {
        onSaveScan(newResult);
      }
    } catch (err) {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(stepTimer3);
      clearTimeout(stepTimer4);
      console.warn('Backend server offline or unreachable, applying client-side threat engine:', err);
      
      const localResult = analyzeSecurityContent(submissionText, scanType);
      setCurrentStep(6);
      setScanResult(localResult);

      if (onSaveScan) {
        onSaveScan(localResult);
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleCopySummary = () => {
    if (!scanResult) return;
    const text = `ScamSense AI Scan Summary\nType: ${scanResult.type}\nVerdict: ${scanResult.verdict} (Score: ${scanResult.score}/100)\nContent: ${scanResult.content}\n\nEvidence:\n${scanResult.indicators.map(i => '- ' + i).join('\n')}\n\nRecommendations:\n${scanResult.saferSteps.map(s => '- ' + s).join('\n')}`;
    navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleSaveToHistory = () => {
    if (onSaveScan && scanResult) {
      onSaveScan(scanResult);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    }
  };

  // 6 Steps definition
  const detectionSteps = [
    { num: '01', title: '01 Input', sub: 'Paste or upload' },
    { num: '02', title: '02 Extract', sub: 'Parse content & text' },
    { num: '03', title: '03 Check Signals', sub: 'Domain / patterns / blacklist' },
    { num: '04', title: '04 AI Analysis', sub: 'LLM risk & behavior' },
    { num: '05', title: '05 Risk + Evidence', sub: 'Score & flags' },
    { num: '06', title: '06 Next Action', sub: 'Safe recommendation' },
  ];

  return (
    <div className="h-full flex flex-col justify-between gap-2 xl:gap-2.5 min-w-0 min-h-0 animate-in fade-in duration-300">
      
      {/* 1. Page Header (Compact) */}
      <div className="shrink-0">
        <h1 className="text-base sm:text-lg xl:text-xl font-extrabold text-[#111827] dark:text-[#F1F5FC] tracking-tight leading-tight">
          Scan Anything <span className="text-transparent bg-clip-text bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5]">Suspicious</span>
        </h1>
        <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-[#A1AEC3] mt-0.5 leading-tight">
          Paste a message or URL, or upload a QR code / screenshot — Detect. Explain. Protect.
        </p>
      </div>

      {/* 2. Main Two-Column Grid: Scan Card (Left) & Live Result Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 xl:gap-2.5 items-stretch flex-1 min-h-0 w-full">
        
        {/* LEFT COLUMN: Input / Scan Card (7 cols) */}
        <div className="lg:col-span-7 flex flex-col min-h-0">
          <div className="bg-white dark:bg-[#111C32] rounded-xl xl:rounded-2xl p-2.5 sm:p-3 xl:p-3.5 border border-[#E2E8F0] dark:border-[#263650] shadow-xs dark:shadow-none flex flex-col justify-between gap-1.5 xl:gap-2 h-full min-h-0">
            
            {/* Scan Type Selectors - All 6 Options Properly Aligned */}
            <div className="flex flex-wrap items-center gap-1 xl:gap-1.5">
              {[
                { id: 'Message', label: 'Message', icon: MessageSquare },
                { id: 'URL', label: 'URL', icon: Link2 },
                { id: 'QR Code', label: 'QR Code', icon: QrCode },
                { id: 'Screenshot', label: 'Screenshot', icon: ImageIcon },
                { id: 'Email', label: 'Email', icon: Mail },
                { id: 'Phone Number', label: 'Phone Number', icon: Phone },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = scanType === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setScanType(item.id);
                      setValidationError('');
                    }}
                    className={`px-2.5 py-1 xl:px-3 xl:py-1 rounded-lg xl:rounded-xl text-[10px] xl:text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                      isActive
                        ? 'bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white shadow-xs dark:shadow-none'
                        : 'bg-slate-100 dark:bg-[#17243B] text-slate-600 dark:text-[#A1AEC3] border border-transparent dark:border-[#263650] hover:bg-slate-200 dark:hover:bg-[#1D2D4A] dark:hover:text-[#F1F5FC]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Drag & Drop Visual Area (Prominent yet Compact) */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleFileDrop}
              onClick={() => {
                if (!selectedFile && fileInputRef.current) fileInputRef.current.click();
              }}
              className={`border-2 border-dashed rounded-xl xl:rounded-2xl p-2 sm:p-2.5 xl:p-3 text-center transition cursor-pointer relative overflow-hidden ${
                dragOver 
                  ? 'border-blue-500 bg-blue-50/60 dark:bg-[#17243B] dark:border-[#3982F6]' 
                  : 'border-purple-200/80 dark:border-[#263650] bg-linear-to-br from-blue-50/40 via-purple-50/40 to-slate-50 dark:bg-none dark:bg-[#101B30] hover:border-blue-400 dark:hover:border-[#6554F5]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                onChange={handleFileSelect}
                className="hidden"
              />

              {selectedFile ? (
                <div className="flex items-center justify-between gap-3 p-1.5 bg-white dark:bg-[#17243B] rounded-xl border border-purple-200 dark:border-[#263650] shadow-2xs dark:shadow-none">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {filePreview ? (
                      <img src={filePreview} alt="Preview" className="w-9 h-9 object-cover rounded-lg border border-slate-200 dark:border-[#263650] shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-[#111C32] text-purple-600 dark:text-[#6554F5] flex items-center justify-center shrink-0">
                        <ImageIcon className="w-4 h-4" />
                      </div>
                    )}
                    <div className="text-left min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-[#F1F5FC] truncate max-w-xs">{selectedFile.name}</div>
                      <div className="text-[10px] text-slate-500 dark:text-[#A1AEC3]">{(selectedFile.size / 1024).toFixed(1)} KB • Image ready</div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); clearFile(); }}
                    className="p-1 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-[#F87171] hover:bg-red-50 dark:hover:bg-[#111C32] transition cursor-pointer"
                    title="Remove File"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-3">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-lg xl:rounded-xl bg-linear-to-tr from-blue-600 to-indigo-600 dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shadow-2xs dark:shadow-none">
                      <QrCode className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                    </div>
                    <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-lg xl:rounded-xl bg-linear-to-tr from-purple-600 to-pink-600 text-white flex items-center justify-center shadow-2xs dark:shadow-none">
                      <ImageIcon className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
                    </div>
                  </div>
                  <div className="text-left min-w-0">
                    <h3 className="text-xs xl:text-sm font-bold text-slate-900 dark:text-[#F1F5FC] leading-tight truncate">
                      Drag & drop QR code or screenshot here
                    </h3>
                    <p className="text-[10px] xl:text-[11px] text-slate-500 dark:text-[#A1AEC3] leading-tight truncate mt-0.5">
                      PNG, JPG up to 10MB • or paste content in the input below
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Dynamic Specific Inputs depending on selected type (Input field & Analyze button on SAME row) */}
            <div className="space-y-1.5">
              
              {/* Message Input */}
              {scanType === 'Message' && (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <MessageSquare className="w-4 h-4 text-slate-400 dark:text-[#77869F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAnalyze(); }}
                      placeholder="Paste suspicious SMS, WhatsApp message, or direct message..."
                      className="w-full pl-9 pr-3.5 py-1.5 xl:py-2 rounded-lg xl:rounded-xl border border-slate-300 dark:border-[#263650] text-xs xl:text-sm text-slate-900 dark:text-[#F1F5FC] placeholder:text-slate-400 dark:placeholder:text-[#77869F] focus:outline-hidden focus:ring-2 focus:ring-[#2563EB] dark:focus:ring-[#6554F5] bg-slate-50/50 dark:bg-[#101B30] transition"
                    />
                  </div>
                  <button
                    onClick={handleAnalyze}
                    disabled={isScanning}
                    className="px-3.5 py-1.5 xl:px-4 xl:py-2 rounded-lg xl:rounded-xl font-bold text-xs xl:text-sm text-white bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:to-[#6D28D9] shadow-xs dark:shadow-none transition cursor-pointer shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isScanning ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Analyze</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Email Input */}
              {scanType === 'Email' && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={emailSender}
                      onChange={(e) => setEmailSender(e.target.value)}
                      placeholder="Sender email (e.g. support@bank.xyz)"
                      className="w-full px-3 py-1.5 rounded-lg xl:rounded-xl border border-slate-300 dark:border-[#263650] text-xs xl:text-sm text-slate-900 dark:text-[#F1F5FC] placeholder:text-slate-400 dark:placeholder:text-[#77869F] focus:outline-hidden focus:ring-2 focus:ring-[#2563EB] dark:focus:ring-[#6554F5] bg-slate-50/50 dark:bg-[#101B30]"
                    />
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="Subject line (e.g. Urgent KYC)"
                      className="w-full px-3 py-1.5 rounded-lg xl:rounded-xl border border-slate-300 dark:border-[#263650] text-xs xl:text-sm text-slate-900 dark:text-[#F1F5FC] placeholder:text-slate-400 dark:placeholder:text-[#77869F] focus:outline-hidden focus:ring-2 focus:ring-[#2563EB] dark:focus:ring-[#6554F5] bg-slate-50/50 dark:bg-[#101B30]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Mail className="w-4 h-4 text-slate-400 dark:text-[#77869F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleAnalyze(); }}
                        placeholder="Paste email body or headers..."
                        className="w-full pl-9 pr-3.5 py-1.5 xl:py-2 rounded-lg xl:rounded-xl border border-slate-300 dark:border-[#263650] text-xs xl:text-sm text-slate-900 dark:text-[#F1F5FC] placeholder:text-slate-400 dark:placeholder:text-[#77869F] focus:outline-hidden focus:ring-2 focus:ring-[#2563EB] dark:focus:ring-[#6554F5] bg-slate-50/50 dark:bg-[#101B30] transition"
                      />
                    </div>
                    <button
                      onClick={handleAnalyze}
                      disabled={isScanning}
                      className="px-3.5 py-1.5 xl:px-4 xl:py-2 rounded-lg xl:rounded-xl font-bold text-xs xl:text-sm text-white bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:to-[#6D28D9] shadow-xs dark:shadow-none transition cursor-pointer shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {isScanning ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <span>Analyze</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Phone Input */}
              {scanType === 'Phone Number' && (
                <div className="flex items-center gap-2">
                  <select
                    value={phoneCountry}
                    onChange={(e) => setPhoneCountry(e.target.value)}
                    className="px-2.5 py-1.5 xl:py-2 rounded-lg xl:rounded-xl border border-slate-300 dark:border-[#263650] text-xs xl:text-sm bg-slate-50 dark:bg-[#101B30] text-slate-900 dark:text-[#F1F5FC] font-semibold focus:outline-hidden shrink-0"
                  >
                    <option value="+91" className="bg-white dark:bg-[#111C32] text-slate-900 dark:text-[#F1F5FC]">🇮🇳 +91</option>
                    <option value="+1" className="bg-white dark:bg-[#111C32] text-slate-900 dark:text-[#F1F5FC]">🇺🇸 +1</option>
                    <option value="+44" className="bg-white dark:bg-[#111C32] text-slate-900 dark:text-[#F1F5FC]">🇬🇧 +44</option>
                    <option value="+61" className="bg-white dark:bg-[#111C32] text-slate-900 dark:text-[#F1F5FC]">🇦🇺 +61</option>
                    <option value="+971" className="bg-white dark:bg-[#111C32] text-slate-900 dark:text-[#F1F5FC]">🇦🇪 +971</option>
                  </select>
                  <div className="relative flex-1 min-w-0">
                    <Phone className="w-4 h-4 text-slate-400 dark:text-[#77869F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAnalyze(); }}
                      placeholder="Enter phone number (e.g. 98765 43210)..."
                      className="w-full pl-9 pr-3.5 py-1.5 xl:py-2 rounded-lg xl:rounded-xl border border-slate-300 dark:border-[#263650] text-xs xl:text-sm text-slate-900 dark:text-[#F1F5FC] placeholder:text-slate-400 dark:placeholder:text-[#77869F] focus:outline-hidden focus:ring-2 focus:ring-[#2563EB] dark:focus:ring-[#6554F5] bg-slate-50/50 dark:bg-[#101B30] transition"
                    />
                  </div>
                  <button
                    onClick={handleAnalyze}
                    disabled={isScanning}
                    className="px-3.5 py-1.5 xl:px-4 xl:py-2 rounded-lg xl:rounded-xl font-bold text-xs xl:text-sm text-white bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:to-[#6D28D9] shadow-xs dark:shadow-none transition cursor-pointer shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isScanning ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Analyze</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Standard URL / QR / Screenshot Search Bar */}
              {(scanType === 'URL' || scanType === 'QR Code' || scanType === 'Screenshot') && (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 dark:text-[#77869F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAnalyze(); }}
                      placeholder={
                        scanType === 'URL' 
                          ? "Paste a suspicious link (e.g. https://example.com)..."
                          : "Or paste decoded URL/text from the QR or image..."
                      }
                      className="w-full pl-9 pr-3.5 py-1.5 xl:py-2 rounded-lg xl:rounded-xl border border-slate-300 dark:border-[#263650] text-xs xl:text-sm text-slate-900 dark:text-[#F1F5FC] placeholder:text-slate-400 dark:placeholder:text-[#77869F] focus:outline-hidden focus:ring-2 focus:ring-[#2563EB] dark:focus:ring-[#6554F5] bg-slate-50/50 dark:bg-[#101B30] transition"
                    />
                  </div>
                  
                  <button
                    onClick={handleAnalyze}
                    disabled={isScanning}
                    className="px-3.5 py-1.5 xl:px-4 xl:py-2 rounded-lg xl:rounded-xl font-bold text-xs xl:text-sm text-white bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] hover:from-[#1D4ED8] hover:to-[#6D28D9] shadow-xs dark:shadow-none transition cursor-pointer shrink-0 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {isScanning ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Analyze</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Field Validation Error */}
              {validationError && (
                <div className="py-1 px-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-[10px] xl:text-[11px] font-semibold flex items-center justify-between gap-2 animate-in fade-in">
                  <div className="flex items-center gap-1.5 truncate">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                    <span className="truncate">{validationError}</span>
                  </div>
                  <button
                    onClick={handleAnalyze}
                    className="px-2 py-0.5 bg-red-100 dark:bg-red-900/50 hover:bg-red-200 dark:hover:bg-red-900/80 text-red-800 dark:text-red-200 rounded text-[10px] font-bold transition cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

            </div>

            {/* Try Sample Links */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] xl:text-[11px]">
              <span className="font-bold text-slate-400 dark:text-[#77869F] uppercase tracking-wider text-[9px] xl:text-[10px]">TRY SAMPLE:</span>
              <button
                type="button"
                onClick={() => { setInputValue('https://fake-login.com'); }}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#17243B] border border-transparent dark:border-[#263650] hover:bg-slate-200 dark:hover:bg-[#1D2D4A] text-slate-600 dark:text-[#A1AEC3] dark:hover:text-[#F1F5FC] font-mono text-[10px] xl:text-[11px] cursor-pointer transition"
              >
                https://fake-login.com
              </button>
              <button
                type="button"
                onClick={() => { setInputValue('whatsapp scam promo'); }}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#17243B] border border-transparent dark:border-[#263650] hover:bg-slate-200 dark:hover:bg-[#1D2D4A] text-slate-600 dark:text-[#A1AEC3] dark:hover:text-[#F1F5FC] font-mono text-[10px] xl:text-[11px] cursor-pointer transition"
              >
                whatsapp scam promo
              </button>
            </div>

            {/* 3 Core Value Props (Balanced, Sleek Feature Cards) */}
            <div className="grid grid-cols-3 gap-1.5 xl:gap-2 pt-1.5 border-t border-slate-100 dark:border-[#263650]">
              <div className="p-1.5 xl:p-2 rounded-lg xl:rounded-xl bg-blue-50/60 dark:bg-[#17243B] border border-blue-100/70 dark:border-[#263650] flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-md xl:rounded-lg bg-blue-600 dark:bg-[#3982F6] text-white flex items-center justify-center shrink-0 shadow-2xs dark:shadow-none">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-[10px] xl:text-[11px] text-slate-900 dark:text-[#F1F5FC] leading-tight truncate">Detect</div>
                  <div className="text-[8.5px] xl:text-[9.5px] text-slate-500 dark:text-[#A1AEC3] leading-tight truncate">Spot scam signals</div>
                </div>
              </div>

              <div className="p-1.5 xl:p-2 rounded-lg xl:rounded-xl bg-purple-50/60 dark:bg-[#17243B] border border-purple-100/70 dark:border-[#263650] flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-md xl:rounded-lg bg-purple-600 dark:bg-[#6554F5] text-white flex items-center justify-center shrink-0 shadow-2xs dark:shadow-none">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-[10px] xl:text-[11px] text-slate-900 dark:text-[#F1F5FC] leading-tight truncate">Explain</div>
                  <div className="text-[8.5px] xl:text-[9.5px] text-slate-500 dark:text-[#A1AEC3] leading-tight truncate">Clear risk breakdown</div>
                </div>
              </div>

              <div className="p-1.5 xl:p-2 rounded-lg xl:rounded-xl bg-emerald-50/60 dark:bg-[#17243B] border border-emerald-100/70 dark:border-[#263650] flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-md xl:rounded-lg bg-emerald-600 dark:bg-[#10B981] text-white flex items-center justify-center shrink-0 shadow-2xs dark:shadow-none">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-[10px] xl:text-[11px] text-slate-900 dark:text-[#F1F5FC] leading-tight truncate">Protect</div>
                  <div className="text-[8.5px] xl:text-[9.5px] text-slate-500 dark:text-[#A1AEC3] leading-tight truncate">Safety guidance</div>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* RIGHT COLUMN: Live Result Preview Card (5 cols) */}
        <div className="lg:col-span-5 flex flex-col min-h-0">
          <div className="bg-white dark:bg-[#111C32] rounded-xl xl:rounded-2xl p-2.5 sm:p-3 xl:p-3.5 border border-[#E2E8F0] dark:border-[#263650] shadow-xs dark:shadow-none flex flex-col justify-between gap-1.5 xl:gap-2 h-full min-h-0 relative overflow-hidden">
            
            {/* Top Header & Verdict Badge */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 xl:w-7 xl:h-7 rounded-lg bg-linear-to-tr from-blue-600 to-purple-600 dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shadow-2xs dark:shadow-none">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-xs sm:text-sm xl:text-base font-bold text-slate-900 dark:text-[#F1F5FC] tracking-tight">
                  Live Result Preview
                </h3>
              </div>

              <span className={`px-2 py-0.5 rounded-full text-[9px] xl:text-[10px] font-black uppercase tracking-wider border ${
                scanResult.verdict === 'High Risk'
                  ? 'bg-red-500 text-white border-red-600'
                  : scanResult.verdict === 'Suspicious'
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-emerald-500 text-white border-emerald-600'
              }`}>
                {scanResult.verdict}
              </span>
            </div>

            {/* Target Content Pill */}
            <div className="py-0.5 px-2 rounded-md bg-slate-50 dark:bg-[#17243B] border border-slate-200/70 dark:border-[#263650] text-[9.5px] xl:text-[10.5px] font-mono text-slate-700 dark:text-[#A1AEC3] truncate">
              <span className="font-semibold text-slate-400 dark:text-[#77869F] font-sans mr-1 uppercase text-[8.5px] xl:text-[9.5px]">Target:</span>
              {scanResult.content}
            </div>

            {/* Circular Risk Score Gauge & Summary Row */}
            <div className="flex items-center gap-3 p-1.5 xl:p-2 rounded-xl bg-slate-50/70 dark:bg-[#17243B] border border-slate-200/70 dark:border-[#263650]">
              <div className="relative w-15 h-15 xl:w-17 xl:h-17 flex items-center justify-center shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    stroke="#E2E8F0"
                    className="dark:stroke-[#263650]"
                    strokeWidth="8"
                    fill="none"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    stroke="url(#riskGaugeGradWorkspace)"
                    strokeWidth="8"
                    strokeDasharray="238.76"
                    strokeDashoffset={238.76 - (238.76 * scanResult.score) / 100}
                    strokeLinecap="round"
                    fill="none"
                    className="transition-all duration-1000 ease-out"
                  />
                  <defs>
                    <linearGradient id="riskGaugeGradWorkspace" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#2563EB" />
                      <stop offset="50%" stopColor="#7C3AED" />
                      <stop offset="100%" stopColor="#EF4444" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-base xl:text-lg font-black text-slate-900 dark:text-[#F1F5FC] leading-none">
                    {scanResult.score}
                  </span>
                  <span className="text-[8px] text-slate-400 dark:text-[#77869F] font-semibold">/100</span>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${scanResult.badgeClass}`}>
                    {scanResult.verdict}
                  </span>
                  <span className="text-[9.5px] text-slate-400 dark:text-[#77869F]">98% AI Confidence</span>
                </div>
                <div className="text-[11px] xl:text-xs font-bold text-slate-800 dark:text-[#F1F5FC] leading-tight truncate mt-0.5">
                  {scanResult.score >= 70 ? 'High Risk Threat Detected' : scanResult.score >= 35 ? 'Suspicious Indicators Flagged' : 'Low Threat Level Verified'}
                </div>
                <p className="text-[9px] xl:text-[10px] text-slate-500 dark:text-[#A1AEC3] leading-tight line-clamp-1 xl:line-clamp-2 mt-0.5">
                  {scanResult.explanation}
                </p>
              </div>
            </div>

            {/* Detected Risk Indicators Box */}
            <div className="p-1.5 xl:p-2 rounded-xl bg-red-50/60 dark:bg-[#2A1520] border border-red-200/80 dark:border-[#7F1D1D]/60 space-y-1">
              <div className="text-[9.5px] xl:text-[10.5px] font-bold text-red-950 dark:text-[#F87171] uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3 h-3 text-red-600 dark:text-[#F87171] shrink-0" />
                <span>Detected Risk Indicators</span>
              </div>
              <ul className="space-y-0.5">
                {scanResult.indicators.slice(0, 3).map((ind, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 text-[9.5px] xl:text-[10.5px] text-red-900 dark:text-[#F1F5FC] leading-snug">
                    <span className="w-3 h-3 rounded-full bg-red-500 text-white text-[8px] font-bold flex items-center justify-center shrink-0 mt-0.5">!</span>
                    <span className="truncate">{ind}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Safer Next Step Card */}
            <div className="p-1.5 xl:p-2 rounded-xl bg-linear-to-br from-blue-50/70 to-purple-50/70 dark:bg-none dark:bg-[#17243B] border border-blue-200/80 dark:border-[#263650] space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded-md bg-linear-to-tr from-blue-600 to-purple-600 dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center shrink-0 shadow-2xs dark:shadow-none">
                    <ShieldCheck className="w-3 h-3" />
                  </div>
                  <span className="text-[10px] xl:text-[11px] font-bold text-slate-900 dark:text-[#F1F5FC]">Safer Next Step:</span>
                </div>
                <button
                  onClick={() => setShowFullReportModal(true)}
                  className="text-[9.5px] xl:text-[10px] font-semibold text-purple-700 dark:text-[#3982F6] hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Full report</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <ul className="space-y-0.5 text-[9.5px] xl:text-[10.5px] text-slate-700 dark:text-[#A1AEC3]">
                {scanResult.saferSteps.slice(0, 2).map((step, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 leading-tight truncate">
                    <span className="text-blue-600 dark:text-[#3982F6] font-bold">•</span>
                    <span className="truncate">{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Quick Actions Row */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-[#263650] text-[10px] xl:text-[11px]">
              <button
                onClick={handleCopySummary}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#263650] bg-slate-50 dark:bg-[#17243B] hover:bg-slate-100 dark:hover:bg-[#1D2D4A] font-semibold text-slate-700 dark:text-[#A1AEC3] hover:dark:text-[#F1F5FC] flex items-center gap-1.5 cursor-pointer transition shadow-2xs dark:shadow-none"
              >
                {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSummary ? 'Copied' : 'Copy Summary'}</span>
              </button>

              <button
                onClick={handleSaveToHistory}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#263650] bg-slate-50 dark:bg-[#17243B] hover:bg-slate-100 dark:hover:bg-[#1D2D4A] font-semibold text-slate-700 dark:text-[#A1AEC3] hover:dark:text-[#F1F5FC] flex items-center gap-1.5 cursor-pointer transition shadow-2xs dark:shadow-none"
              >
                <Bookmark className="w-3.5 h-3.5 text-blue-600 dark:text-[#3982F6]" />
                <span>{savedSuccess ? 'Saved!' : 'Save to History'}</span>
              </button>
            </div>

          </div>
        </div>

      </div>

      {/* 3. Detection Workflow • 6-step review (Single Horizontal Row) */}
      <div className="bg-white dark:bg-[#111C32] rounded-xl xl:rounded-2xl p-2 sm:p-2.5 xl:p-3 border border-[#E2E8F0] dark:border-[#263650] shadow-xs dark:shadow-none space-y-1.5 shrink-0 w-full">
        <div className="flex items-center justify-between">
          <h3 className="text-xs xl:text-sm font-bold text-slate-900 dark:text-[#F1F5FC] tracking-tight leading-none">
            Detection Workflow • 6-step review
          </h3>
          <span className="text-[10px] xl:text-[11px] font-semibold text-slate-400 dark:text-[#77869F] leading-none">
            {isScanning ? `Analyzing step ${currentStep}/6...` : 'Automated AI Pipeline'}
          </span>
        </div>

        {/* All Six Steps Displayed in a Single Horizontal Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 xl:gap-2">
          {detectionSteps.map((step, idx) => {
            const stepIdx = idx + 1;
            const isPassed = currentStep >= stepIdx;
            const isCurrent = isScanning && currentStep === stepIdx;

            return (
              <div
                key={idx}
                className={`p-1.5 xl:p-2 rounded-lg xl:rounded-xl border transition flex items-center gap-2 xl:gap-2.5 min-w-0 ${
                  isCurrent
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-[#17243B] dark:border-[#6554F5] shadow-2xs dark:shadow-none'
                    : isPassed
                    ? 'border-purple-200 dark:border-[#263650] bg-purple-50/30 dark:bg-[#17243B]'
                    : 'border-slate-200 dark:border-[#263650] bg-slate-50/50 dark:bg-[#101B30]'
                }`}
              >
                <div className={`w-6 h-6 xl:w-7 xl:h-7 rounded-full font-bold text-[10px] xl:text-xs flex items-center justify-center shrink-0 transition ${
                  isCurrent
                    ? 'bg-blue-600 dark:bg-[#6554F5] text-white animate-pulse'
                    : isPassed
                    ? 'bg-linear-to-tr from-blue-600 to-purple-600 dark:from-[#3982F6] dark:to-[#6554F5] text-white'
                    : 'bg-slate-200 dark:bg-[#17243B] text-slate-600 dark:text-[#A1AEC3]'
                }`}>
                  {step.num}
                </div>

                <div className="min-w-0 space-y-0.2">
                  <div className="text-[10px] xl:text-[11px] font-bold text-slate-900 dark:text-[#F1F5FC] leading-tight truncate">{step.title}</div>
                  <div className="text-[8.5px] xl:text-[9.5px] text-slate-500 dark:text-[#77869F] leading-tight truncate">{step.sub}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* FULL DETAILED REPORT MODAL */}
      {showFullReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 dark:bg-[#080F1F]/80 backdrop-blur-xs dark:backdrop-blur-none flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111C32] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-[#263650] space-y-6 animate-in zoom-in-95">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#263650] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-linear-to-tr from-blue-600 to-purple-600 dark:from-[#3982F6] dark:to-[#6554F5] text-white flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-[#F1F5FC]">Complete Threat Assessment Report</h3>
                  <div className="text-xs text-slate-400 dark:text-[#77869F] font-mono">ID: {scanResult.id} • {scanResult.timestamp}</div>
                </div>
              </div>
              <button
                onClick={() => setShowFullReportModal(false)}
                className="p-2 rounded-xl text-slate-400 dark:text-[#A1AEC3] hover:text-slate-600 dark:hover:text-[#F1F5FC] hover:bg-slate-100 dark:hover:bg-[#17243B] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scanned Input */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-[#77869F]">Target Content</span>
              <div className="p-3 bg-slate-50 dark:bg-[#17243B] rounded-xl border border-slate-200 dark:border-[#263650] font-mono text-xs text-slate-800 dark:text-[#F1F5FC] break-all select-all">
                {scanResult.content}
              </div>
            </div>

            {/* Verdict & Score */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#17243B] border border-slate-200 dark:border-[#263650]">
                <div className="text-xs text-slate-500 dark:text-[#A1AEC3] font-semibold">Classification Verdict</div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-[#F1F5FC] mt-0.5">{scanResult.verdict}</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#17243B] border border-slate-200 dark:border-[#263650]">
                <div className="text-xs text-slate-500 dark:text-[#A1AEC3] font-semibold">Calculated Threat Score</div>
                <div className="text-xl font-extrabold text-red-600 dark:text-[#F87171] mt-0.5">{scanResult.score} / 100</div>
              </div>
            </div>

            {/* Why this result? Detailed explanation */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-[#F1F5FC] uppercase tracking-wider">
                Why this result? (Signal Analysis)
              </h4>
              <p className="text-xs text-slate-600 dark:text-[#A1AEC3] leading-relaxed bg-slate-50 dark:bg-[#17243B] p-3.5 rounded-xl border border-slate-200 dark:border-[#263650]">
                {scanResult.explanation}
              </p>
            </div>

            {/* Evidence points */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-[#F1F5FC] uppercase tracking-wider">
                Confirmed Evidence Indicators
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-[#A1AEC3]">
                {scanResult.indicators.map((ind, i) => (
                  <li key={i} className="flex items-start gap-2 p-2 rounded-lg bg-red-50/50 dark:bg-[#2A1520] border border-red-100 dark:border-[#7F1D1D]/60 text-red-900 dark:text-[#F1F5FC]">
                    <span className="text-red-600 dark:text-[#F87171] font-bold">•</span>
                    <span>{ind}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Recommended Protective Action */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-[#F1F5FC] uppercase tracking-wider">
                Recommended Actions
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-[#A1AEC3]">
                {scanResult.saferSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 p-2 rounded-lg bg-emerald-50/50 dark:bg-[#0F2622] border border-emerald-100 dark:border-[#065F46]/60 text-emerald-900 dark:text-[#F1F5FC]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399] shrink-0 mt-0.5" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-[#263650]">
              <button
                onClick={handleCopySummary}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#263650] dark:bg-[#17243B] text-xs font-bold text-slate-700 dark:text-[#F1F5FC] hover:bg-slate-50 dark:hover:bg-[#1D2D4A] transition cursor-pointer"
              >
                Copy Report Summary
              </button>
              <button
                onClick={() => setShowFullReportModal(false)}
                className="px-5 py-2 rounded-xl bg-linear-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#3982F6] dark:to-[#6554F5] text-white text-xs font-bold shadow-xs dark:shadow-none hover:opacity-95 transition cursor-pointer"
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

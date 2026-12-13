import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import LandingNavbar from './components/LandingNavbar';
import Hero from './components/Hero';
import TrustStrip from './components/TrustStrip';
import Features from './components/Features';
import HowItWorks from './components/HowItWorks';
import SampleShowcase from './components/SampleShowcase';
import ThreatIntel from './components/ThreatIntel';
import TechnologyTrustSection from './components/TechnologyTrustSection';
import WhyScamSense from './components/WhyScamSense';
import CTASection from './components/CTASection';
import LandingFooter from './components/LandingFooter';
import SignInPage from './components/SignInPage';
import SignUpPage from './components/SignUpPage';
import ForgotPasswordPage from './components/ForgotPasswordPage';
import Dashboard from './components/Dashboard';

function AppContent() {
  const { user, loading, signOutUser } = useAuth();
  
  // Current view state: 'landing' | 'signin' | 'signup' | 'forgot-password' | 'dashboard'
  const [currentView, setCurrentView] = useState(() => {
    if (typeof window !== 'undefined') {
      if (window.location.hash === '#dashboard' || window.location.pathname === '/dashboard') {
        return 'dashboard';
      }
      const stored = localStorage.getItem('scamsense_current_view');
      if (stored) return stored;
    }
    return 'dashboard';
  });
  const [activeTab, setActiveTab] = useState('home');

  // Automatically enter dashboard when auth completes (e.g. returning from Google Redirect flow)
  React.useEffect(() => {
    if (!loading && user && (currentView === 'signin' || currentView === 'signup' || currentView === 'forgot-password')) {
      setCurrentView('dashboard');
      setActiveTab('home');
      if (typeof window !== 'undefined') {
        localStorage.setItem('scamsense_current_view', 'dashboard');
        window.location.hash = 'dashboard';
      }
    }
  }, [loading, user, currentView]);

  // Navigation handlers
  const navigateTo = (view, tab = 'home') => {
    // Protected route check: Dashboard requires an authenticated user
    const hasStoredUser = typeof window !== 'undefined' && !!localStorage.getItem('scamsense_user');
    if (view === 'dashboard' && !user && !hasStoredUser) {
      setCurrentView('signin');
      if (typeof window !== 'undefined') localStorage.setItem('scamsense_current_view', 'signin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setCurrentView(view);
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      localStorage.setItem('scamsense_current_view', view);
      if (view === 'dashboard') {
        window.location.hash = 'dashboard';
      } else if (window.location.hash === '#dashboard') {
        history.replaceState(null, '', window.location.pathname);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToHowItWorks = () => {
    if (currentView !== 'landing') {
      setCurrentView('landing');
      setTimeout(() => {
        const el = document.getElementById('how-it-works');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      const el = document.getElementById('how-it-works');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Loading spinner during auth state restoration
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFF] dark:bg-[#070B17] flex items-center justify-center transition-colors">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide uppercase">
            Initializing ScamSense AI...
          </span>
        </div>
      </div>
    );
  }

  // View: Dashboard (Strictly protected for authenticated users)
  if (currentView === 'dashboard') {
    const hasStoredUser = typeof window !== 'undefined' && !!localStorage.getItem('scamsense_user');
    if (!user && !hasStoredUser) {
      // Unauthenticated visitor trying to view dashboard -> redirect to signin
      return (
        <SignInPage
          onNavigateToSignUp={() => navigateTo('signup')}
          onNavigateToForgotPassword={() => navigateTo('forgot-password')}
          onBackToHome={() => navigateTo('landing')}
          onSuccessRedirect={() => navigateTo('dashboard', 'home')}
        />
      );
    }

    return (
      <Dashboard 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onSignOut={async () => {
          await signOutUser();
          navigateTo('landing');
        }} 
        onBackToHome={() => navigateTo('landing')}
        onLearnHowItWorks={scrollToHowItWorks}
      />
    );
  }

  // View: Sign In
  if (currentView === 'signin') {
    return (
      <SignInPage
        onNavigateToSignUp={() => navigateTo('signup')}
        onNavigateToForgotPassword={() => navigateTo('forgot-password')}
        onBackToHome={() => navigateTo('landing')}
        onSuccessRedirect={() => navigateTo('dashboard', 'home')}
      />
    );
  }

  // View: Sign Up / Create Account
  if (currentView === 'signup') {
    return (
      <SignUpPage
        onNavigateToSignIn={() => navigateTo('signin')}
        onBackToHome={() => navigateTo('landing')}
        onSuccessRedirect={() => navigateTo('dashboard', 'home')}
      />
    );
  }

  // View: Forgot Password
  if (currentView === 'forgot-password') {
    return (
      <ForgotPasswordPage
        onNavigateToSignIn={() => navigateTo('signin')}
        onBackToHome={() => navigateTo('landing')}
      />
    );
  }

  const handleStartScanning = () => {
    if (user) {
      navigateTo('dashboard', 'scan');
    } else {
      navigateTo('signin');
    }
  };

  // View: Landing Page (Default)
  return (
    <div className="min-h-screen bg-[#F8FAFF] dark:bg-[#070B17] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col justify-between selection:bg-blue-600 selection:text-white transition-colors duration-200">
      {/* Landing Navigation Bar */}
      <LandingNavbar 
        onNavigate={(view, tab = 'home') => {
          if (view === 'auth' || view === 'signin') navigateTo('signin');
          else if (view === 'signup') navigateTo('signup');
          else if (view === 'dashboard') navigateTo('dashboard', tab);
          else navigateTo('landing');
        }} 
        currentView={currentView} 
      />

      {/* Main Content Sections */}
      <main className="flex-grow">
        {/* 1. Hero with Security Scanner Live Preview */}
        <Hero 
          onStartScanning={handleStartScanning} 
          onExploreHowItWorks={scrollToHowItWorks} 
        />

        {/* 2. Trust and Credibility Strip */}
        <TrustStrip />

        {/* 3. Features 4-in-1 Suite */}
        <Features onSelectFeature={handleStartScanning} />

        {/* 4. How It Works 6-Step Pipeline */}
        <HowItWorks />

        {/* 5. Live Sample Showcase (Explainable AI Demonstration) */}
        <SampleShowcase onTryLiveScan={handleStartScanning} />

        {/* 6. Technology & Multi-Layer Threat Intelligence */}
        <TechnologyTrustSection />

        {/* 7. Why ScamSense Core Value Pillars */}
        <WhyScamSense onStartScanning={handleStartScanning} />

        {/* 8. Threat Intelligence Advisory Feed */}
        <ThreatIntel onExploreIntel={() => navigateTo('signin')} />

        {/* 9. Final Call to Action */}
        <CTASection 
          onStartScanning={handleStartScanning} 
          onTryDemo={() => {
            const el = document.getElementById('showcase');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          onCreateAccount={() => navigateTo('signup')} 
        />
      </main>

      {/* 8. Dark Navy Footer */}
      <LandingFooter 
        onNavigate={(view) => {
          if (view === 'auth' || view === 'signin') navigateTo('signin');
          else if (view === 'signup') navigateTo('signup');
          else navigateTo('landing');
        }} 
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

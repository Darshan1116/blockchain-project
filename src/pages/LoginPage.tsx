import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Mail, KeyRound, ShieldCheck, User } from 'lucide-react';
import { Card, cn } from '../components/UI';

import { ticketApi } from '../api/ticketApi';

interface LoginPageProps {
  onLogin: (role: 'admin' | 'user', email: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError('');
    setPreviewUrl(null);
    try {
      const res = await ticketApi.sendOtp(email);
      if (res.data.previewUrl) {
        setPreviewUrl(res.data.previewUrl);
      }
      setStep('otp');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) return;
    setLoading(true);
    setError('');
    try {
      await ticketApi.verifyOtp(email, otp);
      alert("Login successful!");
      onLogin(role, email);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-950 to-slate-900 px-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 mb-4 shadow-xl">
            <ShieldCheck className="w-8 h-8 text-emerald-500" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">BlockTicket</h1>
          <p className="text-slate-400 mt-2">Sign in to access your account</p>
        </div>

        <Card className="p-8 bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-3xl shadow-2xl">
          {/* Role Selector */}
          <div className="flex p-1 bg-slate-800/50 rounded-xl mb-8 border border-slate-700/50">
            <button
              onClick={() => { setRole('user'); setStep('email'); setOtp(''); }}
              className={cn(
                "flex-1 py-2.5 text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-all",
                role === 'user' ? "bg-slate-700 text-white shadow-md" : "text-slate-400 hover:text-slate-200"
              )}
            >
              <User className="w-4 h-4" />
              User
            </button>
            <button
              onClick={() => { setRole('admin'); setStep('email'); setOtp(''); }}
              className={cn(
                "flex-1 py-2.5 text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-all",
                role === 'admin' ? "bg-slate-700 text-white shadow-md" : "text-slate-400 hover:text-slate-200"
              )}
            >
              <ShieldCheck className="w-4 h-4" />
              Admin
            </button>
          </div>

          {step === 'email' ? (
            <form onSubmit={handleSendOtp} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Email Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
                    placeholder="Enter your email"
                  />
                </div>
              </div>

              {error && <p className="text-sm text-red-400 text-center">{error}</p>}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading || !email}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl px-6 py-3.5 font-medium shadow-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  'Send OTP'
                )}
              </motion.button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              <div className="text-center mb-6">
                <p className="text-sm text-slate-400">
                  We sent a code to <span className="text-white font-medium">{email}</span>
                </p>
                {previewUrl && (
                  <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-400 hover:underline block mt-2">
                    [Dev Mode] Click here to view the test email
                  </a>
                )}
                <button 
                  type="button" 
                  onClick={() => setStep('email')}
                  className="text-emerald-500 text-sm mt-1 hover:underline"
                >
                  Change email
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">One-Time Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <KeyRound className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="text"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full bg-slate-800/50 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all tracking-widest text-center text-lg"
                    placeholder="0000"
                    maxLength={4}
                  />
                </div>
              </div>

              {error && <p className="text-sm text-red-400 text-center">{error}</p>}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading || otp.length < 4}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl px-6 py-3.5 font-medium shadow-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  'Verify & Login'
                )}
              </motion.button>
            </form>
          )}
        </Card>
      </motion.div>
    </div>
  );
};

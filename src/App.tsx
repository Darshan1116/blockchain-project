import React, { useState, useEffect } from 'react';
import { OrganizerDashboard } from './pages/OrganizerDashboard';
import { TicketPage } from './pages/TicketPage';
import { TransferTicketPage } from './pages/TransferTicketPage';
import { EntryGateScanner } from './pages/EntryGateScanner';
import { EventsPage } from './pages/EventsPage';
import { ShieldCheck, LayoutDashboard, Ticket, Scan, Wallet, Loader2, ChevronLeft, Calendar, MapPin } from 'lucide-react';
import { cn, Badge } from './components/UI';
import { ticketApi } from './api/ticketApi';
import { motion } from 'motion/react';
import { TicketQR } from './components/TicketQR';
import { LoginPage } from './pages/LoginPage';

type View = 'dashboard' | 'ticket' | 'transfer' | 'scanner' | 'my-tickets' | 'events';

export default function App() {
  console.log("--- APP.TSX STARTING ---");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [view, setView] = useState<View>('dashboard');
  const [previousView, setPreviousView] = useState<View>('dashboard');
  const [role, setRole] = useState<'admin' | 'user'>('admin');
  const [userEmail, setUserEmail] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string>('0');
  const [userAddress] = useState('0x71C7656EC7ab88b098defB751B7401B5f6d8976F');
  const [myTickets, setMyTickets] = useState<any[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const handleLogin = (selectedRole: 'admin' | 'user', email: string) => {
    setRole(selectedRole);
    setUserEmail(email);
    setIsAuthenticated(true);
    setView(selectedRole === 'admin' ? 'dashboard' : 'events');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserEmail('');
    setRole('user');
    setView('events');
  };

  const handleSetView = (newView: View) => {
    if (newView !== view) {
      setPreviousView(view);
      setView(newView);
    }
  };

  useEffect(() => {
    if (role === 'user' && view === 'dashboard') {
      handleSetView('events');
    }
  }, [role, view]);

  useEffect(() => {
    if (view === 'my-tickets') {
      const fetchMyTickets = async () => {
        setLoadingTickets(true);
        try {
          const res = await ticketApi.getMyTickets(userAddress);
          setMyTickets(Array.isArray(res.data) ? res.data : []);
        } catch (err: any) {
          const errorMessage = err.response?.data?.error || err.message;
          const stack = err.response?.data?.stack;
          console.error("Failed to fetch tickets:", errorMessage, stack);
        } finally {
          setLoadingTickets(false);
        }
      };
      fetchMyTickets();
    }
  }, [view, userAddress]);

  const renderView = () => {
    switch (view) {
      case 'dashboard':
        return <OrganizerDashboard role={role} />;
      case 'ticket':
        return <TicketPage ticketId={selectedTicketId} onTransfer={() => handleSetView('transfer')} onBack={() => handleSetView('my-tickets')} />;
      case 'transfer':
        return <TransferTicketPage ticketId={selectedTicketId} onComplete={() => handleSetView('ticket')} onBack={() => handleSetView('ticket')} />;
      case 'scanner':
        return <EntryGateScanner onBack={() => handleSetView(previousView)} />;
      case 'events':
        return <EventsPage userAddress={userAddress} onBuySuccess={() => handleSetView('my-tickets')} />;
      case 'my-tickets':
        return (
          <div className="py-12 space-y-10">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => handleSetView('dashboard')}
                className="p-2 hover:bg-slate-800 rounded-full transition-colors text-slate-400 hover:text-white"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <h2 className="text-3xl font-bold text-white">My Wallet</h2>
            </div>
            
            <p className="text-slate-400">
              {loadingTickets ? 'Checking blockchain for your tickets...' : 'Select a ticket to view details.'}
            </p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
              {loadingTickets ? (
                <div className="col-span-full flex flex-col items-center gap-2 text-slate-400">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <p className="text-sm">Syncing...</p>
                </div>
              ) : myTickets.length === 0 ? (
                <div className="col-span-full p-10 border border-slate-800 bg-slate-900/50 rounded-3xl text-slate-400 max-w-md mx-auto text-center">
                  <Ticket className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>No tickets found for your address.</p>
                  <p className="text-xs mt-2">Issue a ticket to {userAddress.slice(0, 6)}... in the Admin tab to see it here.</p>
                </div>
              ) : (
                myTickets.map(ticket => (
                  <motion.button 
                    key={ticket.token_id}
                    whileHover={{ scale: 1.02, boxShadow: "0 0 20px rgba(79, 70, 229, 0.3)" }}
                    onClick={() => { setSelectedTicketId(ticket.token_id); handleSetView('ticket'); }}
                    className="p-6 bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl text-left space-y-4 group relative overflow-hidden shadow-xl"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-700/30 to-purple-700/30 opacity-50 pointer-events-none" />
                    
                    <div className="absolute top-4 right-4 z-10">
                      <div className={cn(
                        "w-2 h-2 rounded-full shadow-[0_0_8px_currentColor]",
                        ticket.is_used ? "bg-red-500 text-red-500" : "bg-emerald-500 text-emerald-500"
                      )} />
                    </div>
                    
                    <div className="relative z-10 flex flex-col items-center mb-6">
                      <TicketQR ticket={ticket} size={120} isUsed={ticket.is_used === 1} />
                    </div>

                    <div className="relative z-10 space-y-2">
                      <h3 className="font-bold text-xl text-white truncate">{ticket.event_name}</h3>
                      
                      <div className="flex flex-col gap-1">
                        {ticket.event_date && (
                          <p className="text-sm text-slate-300 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-emerald-500" /> {ticket.event_date} {ticket.event_time}
                          </p>
                        )}
                        {ticket.event_location && (
                          <p className="text-sm text-slate-300 flex items-center gap-2 truncate">
                            <MapPin className="w-4 h-4 text-emerald-500" /> {ticket.event_location}
                          </p>
                        )}
                      </div>
                      
                      <div className="pt-4 border-t border-slate-800/50 flex justify-between items-center">
                        <span className="text-xs text-slate-500 uppercase tracking-widest">Token ID</span>
                        <span className="text-xs text-slate-300 font-mono">#{ticket.token_id}</span>
                      </div>
                    </div>
                  </motion.button>
                ))
              )}
            </div>
          </div>
        );
      default:
        return <OrganizerDashboard />;
    }
  };

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 to-slate-900 text-slate-400 font-sans pb-20">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-6 py-4">
        {process.env.NODE_ENV !== 'production' && (
          <div className="bg-amber-900/30 border-b border-amber-800/50 px-6 py-1.5 text-[10px] font-bold text-amber-500 uppercase tracking-widest text-center">
            Development Mode: Using Local Blockchain Simulation
          </div>
        )}
        <div className="max-w-7xl mx-auto flex items-center justify-between mt-2">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => handleSetView('dashboard')}>
            <div className="bg-slate-800 p-2 rounded-lg border border-slate-700">
              <Ticket className="text-emerald-500 w-5 h-5" />
            </div>
            <span className="font-bold text-xl tracking-tight hidden sm:block text-white">BlockTicket</span>
          </div>
          
          <div className="flex items-center gap-1 bg-slate-800/50 p-1 rounded-xl border border-slate-800">
            {role === 'admin' ? (
              <>
                <NavItem active={view === 'dashboard'} onClick={() => handleSetView('dashboard')} icon={<LayoutDashboard className="w-4 h-4" />} label="Admin" />
                <NavItem active={view === 'scanner'} onClick={() => handleSetView('scanner')} icon={<Scan className="w-4 h-4" />} label="Scanner" />
              </>
            ) : (
              <NavItem active={view === 'events'} onClick={() => handleSetView('events')} icon={<Calendar className="w-4 h-4" />} label="Events" />
            )}
            <NavItem active={view === 'my-tickets' || view === 'ticket' || view === 'transfer'} onClick={() => handleSetView('my-tickets')} icon={<Wallet className="w-4 h-4" />} label="Wallet" />
          </div>

          <div className="flex items-center gap-2 ml-4">
            <div className="hidden md:flex items-center gap-3 bg-slate-800 border-b border-slate-700 px-4 py-1.5 rounded-full hover:bg-slate-700 transition-colors">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              <span className="text-xs font-mono text-slate-300">{userEmail}</span>
            </div>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors border border-red-500/20"
            >
              Logout
            </button>
          </div>
          
          <button 
            onClick={() => {
              navigator.clipboard.writeText(userAddress);
              alert("Address copied to clipboard!");
            }}
            className="hidden md:flex items-center gap-3 bg-slate-800 border-b border-slate-700 px-4 py-1.5 rounded-full hover:bg-slate-700 transition-colors"
          >
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
            <span className="text-xs font-mono text-slate-300">{userAddress.slice(0, 6)}...{userAddress.slice(-4)}</span>
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {renderView()}
      </main>

      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-md border-t border-slate-800 px-6 py-3 flex justify-around items-center z-50">
        {role === 'admin' ? (
          <>
            <MobileNavItem active={view === 'dashboard'} onClick={() => handleSetView('dashboard')} icon={<LayoutDashboard className="w-6 h-6" />} />
            <MobileNavItem active={view === 'scanner'} onClick={() => handleSetView('scanner')} icon={<Scan className="w-6 h-6" />} />
          </>
        ) : (
          <MobileNavItem active={view === 'events'} onClick={() => handleSetView('events')} icon={<Calendar className="w-6 h-6" />} />
        )}
        <MobileNavItem active={view === 'my-tickets'} onClick={() => handleSetView('my-tickets')} icon={<Wallet className="w-6 h-6" />} />
      </div>
    </div>
  );
}

const NavItem = ({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) => (
  <button 
    onClick={onClick}
    className={cn(
      "px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2", 
      active ? "bg-slate-700 shadow-sm text-white" : "text-slate-400 hover:text-slate-200"
    )}
  >
    {icon}
    <span className="hidden md:inline">{label}</span>
  </button>
);

const MobileNavItem = ({ active, onClick, icon }: { active: boolean; onClick: () => void; icon: React.ReactNode }) => (
  <button 
    onClick={onClick}
    className={cn(
      "p-2 rounded-xl transition-all", 
      active ? "text-white" : "text-slate-500"
    )}
  >
    {icon}
  </button>
);

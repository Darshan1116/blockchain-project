import React, { useState, useEffect } from 'react';
import { ticketApi } from '../api/ticketApi';
import { Card, Button, Input, Badge, cn } from '../components/UI';
import { PlusCircle, Ticket, ShieldCheck, Key, Lock, Send, ChevronDown, ChevronUp, Calendar, MapPin, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const OrganizerDashboard = ({ role = 'admin' }: { role?: 'admin' | 'user' }) => {
  const [tickets, setTickets] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issuingToWallet, setIssuingToWallet] = useState(false);
  const [error, setError] = useState('');
  const [issueError, setIssueError] = useState('');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ticketsRes, eventsRes] = await Promise.all([
        ticketApi.getAllTicketsAdmin(),
        ticketApi.getAdminEvents()
      ]);
      setTickets(Array.isArray(ticketsRes.data) ? ticketsRes.data : []);
      setEvents(Array.isArray(eventsRes.data) ? eventsRes.data : []);
    } catch (err: any) {
      console.error("Failed to load data:", err);
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role === 'admin') {
      fetchData();
    }
  }, [role]);

  const handleCreateEvent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIssuing(true);
    setError('');
    const formData = new FormData(e.currentTarget);
    
    try {
      await ticketApi.createEvent({
        name: formData.get('eventName') as string,
        date: formData.get('eventDate') as string,
        time: formData.get('eventTime') as string,
        location: formData.get('eventLocation') as string,
        totalTickets: parseInt(formData.get('quantity') as string) || 1,
        price: parseFloat(formData.get('price') as string) || 0
      });
      fetchData();
      (e.target as HTMLFormElement).reset();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create event');
    } finally {
      setIssuing(false);
    }
  };

  const handleIssueTicket = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIssuingToWallet(true);
    setIssueError('');
    const formData = new FormData(e.currentTarget);
    
    try {
      await ticketApi.buyTicket(
        formData.get('eventId') as string,
        parseInt(formData.get('quantity') as string) || 1,
        formData.get('userAddress') as string
      );
      fetchData();
      (e.target as HTMLFormElement).reset();
    } catch (err: any) {
      setIssueError(err.response?.data?.error || 'Failed to issue tickets');
    } finally {
      setIssuingToWallet(false);
    }
  };

  const toggleRow = (id: string) => {
    setExpandedRow(expandedRow === id ? null : id);
  };

  const handleClearData = async () => {
    if (window.confirm('Are you sure you want to delete ALL events and tickets? This will completely reset the app and cannot be undone.')) {
      setClearing(true);
      try {
        await ticketApi.clearAllData();
        await fetchData();
      } catch (err) {
        console.error("Failed to clear data:", err);
        alert('Failed to clear data');
      } finally {
        setClearing(false);
      }
    }
  };

  return (
    <div className="space-y-10">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">BlockTicket Admin Dashboard</h1>
          <p className="text-slate-400">Manage events and blockchain-secured tickets</p>
        </div>
        <div className="flex items-center gap-3 bg-slate-900/80 border border-slate-800 px-4 py-2 rounded-full">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
          <span className="text-sm font-mono text-slate-300">Admin Active</span>
        </div>
      </div>

      {/* EVENT BANNER CARDS */}
      {events.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map(event => (
            <motion.div 
              key={event.id}
              whileHover={{ scale: 1.02, boxShadow: "0 0 20px rgba(79, 70, 229, 0.4)" }}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-6 opacity-20">
                <Ticket className="w-24 h-24" />
              </div>
              <div className="relative z-10 space-y-4">
                <h3 className="text-2xl font-bold truncate">{event.name}</h3>
                <div className="space-y-1">
                  <p className="text-indigo-100 flex items-center gap-2 text-sm">
                    <Calendar className="w-4 h-4" /> {event.date} {event.time}
                  </p>
                  <p className="text-indigo-100 flex items-center gap-2 text-sm truncate">
                    <MapPin className="w-4 h-4" /> {event.location}
                  </p>
                </div>
                <div className="pt-4 border-t border-indigo-400/30 flex justify-between items-center">
                  <p className="text-sm font-medium">
                    <span className="text-2xl font-bold">{event.available_tickets}</span> / {event.total_tickets} Available
                  </p>
                  <p className="text-lg font-bold text-emerald-300">
                    ${event.price?.toFixed(2) || '0.00'}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* CREATE TICKETS CARD */}
        <Card className="p-6 space-y-6 bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl shadow-xl">
          <div className="flex items-center gap-3">
            <div className="bg-slate-800 p-2 rounded-lg border border-slate-700">
              <PlusCircle className="text-emerald-500 w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-white">Create Tickets</h2>
          </div>
          
          <form onSubmit={handleCreateEvent} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Event Name</label>
              <input name="eventName" required className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Total Tickets</label>
                <input name="quantity" required type="number" min="1" className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Ticket Price ($)</label>
                <input name="price" required type="number" min="0" step="0.01" className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Event Date</label>
                <input name="eventDate" required type="date" className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none [color-scheme:dark]" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">Event Time</label>
                <input name="eventTime" required type="time" className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none [color-scheme:dark]" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Location Coordinates or Google Maps URL</label>
              <input 
                name="eventLocation" 
                required 
                placeholder="e.g. 13.033776, 80.179244 or https://maps.google.com/..."
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none" 
              />
            </div>
            
            {error && <p className="text-xs text-red-400 font-medium">{error}</p>}
            
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit" 
              disabled={issuing}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg px-6 py-3 flex items-center justify-center gap-2 shadow-lg font-medium transition-colors disabled:opacity-50"
            >
              <PlusCircle className="w-5 h-5" />
              {issuing ? 'Generating...' : 'Generate Tickets'}
            </motion.button>
            
            <div className="flex items-center gap-2 justify-center text-[10px] text-slate-500 font-medium text-center pt-2">
              <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
              Automatically generates RSA keys and SHA-256 hashes
            </div>
          </form>
        </Card>

        {/* ISSUE TICKETS CARD */}
        <Card className="p-6 space-y-6 bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl shadow-xl">
          <div className="flex items-center gap-3">
            <div className="bg-slate-800 p-2 rounded-lg border border-slate-700">
              <Send className="text-emerald-500 w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-white">Issue Tickets to Wallet</h2>
          </div>
          
          <form onSubmit={handleIssueTicket} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Recipient Wallet Address</label>
              <input name="userAddress" required placeholder="0x..." className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Select Event</label>
              <select name="eventId" required className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none appearance-none">
                <option value="">-- Select an Event --</option>
                {events.map(e => (
                  <option key={e.id} value={e.id} disabled={e.available_tickets === 0}>
                    {e.name} ({e.available_tickets} available)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Number of Tickets</label>
              <input name="quantity" required type="number" min="1" className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
            </div>
            
            {issueError && <p className="text-xs text-red-400 font-medium">{issueError}</p>}
            
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit" 
              disabled={issuingToWallet}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-6 py-3 flex items-center justify-center gap-2 shadow-lg font-medium transition-colors disabled:opacity-50 mt-4"
            >
              <Send className="w-5 h-5" />
              {issuingToWallet ? 'Issuing...' : 'Issue Ticket'}
            </motion.button>
          </form>
        </Card>
      </div>

      {/* ISSUED TICKETS TABLE */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white">Issued Tickets</h2>
          <div className="flex items-center gap-4">
            <button 
              onClick={handleClearData} 
              disabled={clearing || loading} 
              className="text-sm text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              {clearing ? 'Clearing...' : 'Clear All'}
            </button>
            <button 
              onClick={fetchData} 
              disabled={loading} 
              className="text-sm text-slate-400 hover:text-white transition-colors disabled:opacity-50"
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/50 border-b border-slate-800 text-slate-400 text-xs uppercase tracking-wider">
                  <th className="p-4 font-medium">Ticket ID</th>
                  <th className="p-4 font-medium">Event</th>
                  <th className="p-4 font-medium">Owner Wallet</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium text-right">Security</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500">No tickets found.</td>
                  </tr>
                ) : (
                  tickets.map(ticket => {
                    const isExpanded = expandedRow === ticket.token_id;
                    let statusColor = 'bg-slate-700 text-slate-300';
                    let statusText = 'Available';
                    
                    if (ticket.status === 'Booked') {
                      statusColor = 'bg-emerald-600/20 text-emerald-400 border border-emerald-600/30';
                      statusText = 'Booked';
                    }
                    if (ticket.is_used) {
                      statusColor = 'bg-red-600/20 text-red-400 border border-red-600/30';
                      statusText = 'Used';
                    }

                    return (
                      <React.Fragment key={ticket.token_id}>
                        <motion.tr 
                          whileHover={{ backgroundColor: 'rgba(30, 41, 59, 0.6)' }}
                          className="transition-colors group"
                        >
                          <td className="p-4 font-mono text-sm text-slate-300">#{ticket.token_id}</td>
                          <td className="p-4 text-sm text-white font-medium">{ticket.event_name}</td>
                          <td className="p-4 font-mono text-xs text-slate-400">
                            {ticket.owner_address ? `${ticket.owner_address.slice(0, 8)}...${ticket.owner_address.slice(-6)}` : '-'}
                          </td>
                          <td className="p-4">
                            <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider", statusColor)}>
                              {statusText}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <button 
                              onClick={() => toggleRow(ticket.token_id)}
                              className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                            >
                              <ShieldCheck className="w-4 h-4" />
                              <span className="hidden sm:inline">Proof</span>
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          </td>
                        </motion.tr>
                        <AnimatePresence>
                          {isExpanded && (
                            <motion.tr
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="bg-slate-900/50"
                            >
                              <td colSpan={5} className="p-0 border-b border-slate-800">
                                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                      <Key className="w-4 h-4 text-slate-400" />
                                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Public Key</p>
                                    </div>
                                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 shadow-inner">
                                      <pre className="text-[9px] font-mono text-slate-400 overflow-x-auto whitespace-pre-wrap max-h-24">
                                        {ticket.public_key || 'No key found'}
                                      </pre>
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                      <Lock className="w-4 h-4 text-red-400" />
                                      <p className="text-xs font-bold text-red-400 uppercase tracking-wider">Private Key</p>
                                    </div>
                                    <div className="bg-slate-950 p-3 rounded-xl border border-red-900/30 shadow-inner">
                                      <pre className="text-[9px] font-mono text-red-400/70 overflow-x-auto whitespace-pre-wrap max-h-24">
                                        {ticket.private_key || 'No key found'}
                                      </pre>
                                    </div>
                                  </div>
                                  <div className="md:col-span-2 space-y-3">
                                    <div className="flex items-center gap-2">
                                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                                      <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider">Cryptographic Proof</p>
                                    </div>
                                    <div className="bg-emerald-950/20 p-4 rounded-xl border border-emerald-900/30 shadow-inner space-y-4">
                                      <div>
                                        <p className="text-[10px] font-bold text-emerald-600 mb-1">Ticket Data Hash (SHA-256):</p>
                                        <pre className="text-xs font-mono text-emerald-400 break-all">
                                          {ticket.blockchain_hash || 'No hash found'}
                                        </pre>
                                      </div>
                                      <div>
                                        <p className="text-[10px] font-bold text-emerald-600 mb-1">RSA Encrypted Secret:</p>
                                        <pre className="text-[10px] font-mono text-emerald-400 break-all max-h-20 overflow-y-auto">
                                          {ticket.encrypted_secret || 'No secret found'}
                                        </pre>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </motion.tr>
                          )}
                        </AnimatePresence>
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

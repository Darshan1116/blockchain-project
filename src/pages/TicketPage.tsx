import React, { useState, useEffect } from 'react';
import { ticketApi } from '../api/ticketApi';
import { Calendar, MapPin, ArrowRightLeft, ChevronLeft, Ticket } from 'lucide-react';
import { TicketQR } from '../components/TicketQR';
import { motion } from 'motion/react';

export const TicketPage = ({ ticketId, onTransfer, onBack }: { ticketId: string; onTransfer: () => void; onBack: () => void }) => {
  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTicket = async () => {
      try {
        const res = await ticketApi.getTicket(ticketId);
        setTicket(res.data);
      } catch (err) {
        setError('Ticket not found or blockchain error');
      } finally {
        setLoading(false);
      }
    };
    fetchTicket();
  }, [ticketId]);

  if (loading) return (
    <div className="py-20 flex justify-center items-center text-slate-400">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mr-3"></div>
      Loading ticket data...
    </div>
  );
  if (error) return <div className="py-20 text-center text-red-500">{error}</div>;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-md mx-auto space-y-6"
    >
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors font-medium"
      >
        <ChevronLeft className="w-5 h-5" />
        Back to Wallet
      </button>

      <div className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-3xl shadow-2xl overflow-hidden relative">
        {/* Top: Event banner header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-8 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 mix-blend-overlay"></div>
          <div className="relative z-10">
            <div className="inline-flex items-center justify-center p-3 bg-white/10 rounded-2xl backdrop-blur-sm mb-4">
              <Ticket className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">{ticket.eventName}</h1>
            <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${ticket.used ? 'bg-red-500/20 text-red-400 border border-red-500/50' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50'}`}>
              {ticket.used ? 'Already Used' : 'Authentic NFT'}
            </div>
          </div>
        </div>

        {/* Ticket Cutouts */}
        <div className="relative h-8 bg-slate-900/80 border-x border-slate-800">
          <div className="absolute top-1/2 -left-4 w-8 h-8 bg-slate-950 rounded-full -translate-y-1/2 border-r border-slate-800"></div>
          <div className="absolute top-1/2 -right-4 w-8 h-8 bg-slate-950 rounded-full -translate-y-1/2 border-l border-slate-800"></div>
          <div className="absolute top-1/2 left-8 right-8 border-t-2 border-dashed border-slate-700 -translate-y-1/2"></div>
        </div>

        {/* Middle: Big QR code */}
        <div className="p-8 flex flex-col items-center bg-slate-900/80">
          <div className="bg-white p-4 rounded-2xl shadow-lg mb-8">
            <TicketQR ticket={ticket} isUsed={ticket.used} size={200} />
          </div>

          {/* Below QR: Ticket ID, Date, Location */}
          <div className="w-full space-y-4 mb-8">
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
              <p className="text-xs font-bold uppercase text-slate-500 tracking-widest mb-1">Ticket ID</p>
              <p className="text-sm font-mono text-white break-all">{ticketId}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
                <div className="flex items-center gap-2 text-slate-400 mb-1">
                  <Calendar className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-widest">Date</span>
                </div>
                <p className="text-sm text-white">{ticket.event_date || 'TBD'}</p>
                {ticket.event_time && <p className="text-xs text-slate-400 mt-1">{ticket.event_time}</p>}
              </div>
              <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
                <div className="flex items-center gap-2 text-slate-400 mb-1">
                  <MapPin className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-widest">Location</span>
                </div>
                {ticket.event_location ? (
                  <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ticket.event_location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-emerald-400 hover:text-emerald-300 hover:underline transition-colors block truncate"
                    title={ticket.event_location}
                  >
                    {ticket.event_location}
                  </a>
                ) : (
                  <p className="text-sm text-white">TBD</p>
                )}
              </div>
            </div>
          </div>

          {/* Action Button */}
          <button 
            onClick={onTransfer}
            disabled={ticket.used}
            className="w-full bg-slate-800 hover:bg-slate-700 text-white rounded-lg px-6 py-3 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-lg hover:shadow-xl"
          >
            <ArrowRightLeft className="w-5 h-5" />
            Transfer Ticket
          </button>
        </div>
      </div>
    </motion.div>
  );
};

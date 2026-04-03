import React, { useState, useEffect } from 'react';
import { ticketApi } from '../api/ticketApi';
import { Card, Button, Badge } from '../components/UI';
import { Ticket, ShieldCheck, Calendar, MapPin, Clock, Minus, Plus } from 'lucide-react';

export const EventsPage = ({ userAddress, onBuySuccess }: { userAddress: string, onBuySuccess: () => void }) => {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await ticketApi.getAvailableEvents();
        setEvents(res.data);
        const initialQuantities: Record<string, number> = {};
        res.data.forEach((e: any) => {
          initialQuantities[e.id] = 1;
        });
        setQuantities(initialQuantities);
      } catch (err) {
        console.error("Failed to load events:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchEvents();
  }, []);

  const handleBookTicket = async (eventId: string) => {
    setBuyingId(eventId);
    try {
      const quantity = quantities[eventId] || 1;
      await ticketApi.buyTicket(eventId, quantity, userAddress);
      
      // Refresh events to update available tickets count
      const res = await ticketApi.getAvailableEvents();
      setEvents(res.data);
      
      onBuySuccess();
    } catch (err: any) {
      console.error("Failed to book tickets:", err);
      alert(err.response?.data?.error || "Failed to book tickets. Please try again.");
    } finally {
      setBuyingId(null);
    }
  };

  const increment = (id: string) => setQuantities(prev => ({ ...prev, [id]: Math.min((prev[id] || 1) + 1, 10) }));
  const decrement = (id: string) => setQuantities(prev => ({ ...prev, [id]: Math.max((prev[id] || 1) - 1, 1) }));

  if (loading) {
    return <div className="py-20 text-center text-zinc-400">Loading events...</div>;
  }

  if (events.length === 0) {
    return (
      <div className="space-y-8 max-w-2xl mx-auto py-8">
        <h2 className="text-3xl font-bold tracking-tight">Upcoming Events</h2>
        <div className="py-20 text-center border-2 border-dashed border-zinc-200 rounded-3xl text-zinc-400">
          No events available at the moment.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-2xl mx-auto py-8">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Upcoming Events</h2>
      </div>

      {events.map((event) => (
        <Card key={event.id} className="overflow-hidden border-2 border-zinc-200 hover:border-zinc-300 transition-all shadow-lg mb-8">
          {/* Event Header Image Placeholder */}
          <div className="h-48 bg-zinc-900 relative flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-zinc-500 via-zinc-900 to-black"></div>
            <Ticket className="w-20 h-20 text-zinc-800 absolute -right-4 -bottom-4 transform rotate-12 opacity-50" />
            <h3 className="text-4xl font-black text-white relative z-10 tracking-tighter uppercase">{event.name}</h3>
          </div>

          <div className="p-8 space-y-8">
            {/* Event Info */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-zinc-600 font-medium">
                  <Calendar className="w-5 h-5 text-zinc-400" />
                  <span>{event.date}</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-600 font-medium">
                  <Clock className="w-5 h-5 text-zinc-400" />
                  <span>{event.time || 'TBD'}</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-600 font-medium">
                  <MapPin className="w-5 h-5 text-zinc-400" />
                  <span>{event.location}</span>
                </div>
              </div>
              <div className="text-left sm:text-right space-y-2">
                <Badge variant="success" className="text-sm px-3 py-1">
                  {event.available_tickets} Tickets Available
                </Badge>
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-8">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* Quantity Selector */}
                <div className="flex items-center justify-between bg-zinc-50 border border-zinc-200 rounded-2xl p-2 w-full sm:w-auto">
                  <button 
                    onClick={() => decrement(event.id)}
                    disabled={(quantities[event.id] || 1) <= 1}
                    className="p-3 hover:bg-white rounded-xl disabled:opacity-50 transition-colors shadow-sm"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <span className="w-16 text-center font-bold text-xl">{quantities[event.id] || 1}</span>
                  <button 
                    onClick={() => increment(event.id)}
                    disabled={(quantities[event.id] || 1) >= Math.min(10, event.available_tickets)}
                    className="p-3 hover:bg-white rounded-xl disabled:opacity-50 transition-colors shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                {/* Book Button */}
                <Button 
                  variant="primary" 
                  className="flex-1 py-6 text-lg w-full"
                  isLoading={buyingId === event.id}
                  onClick={() => handleBookTicket(event.id)}
                  disabled={event.available_tickets < (quantities[event.id] || 1)}
                >
                  Book {quantities[event.id] || 1} Ticket{(quantities[event.id] || 1) > 1 ? 's' : ''}
                </Button>
              </div>
              
              <div className="flex items-center justify-center gap-2 mt-6 text-xs text-zinc-400 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Each ticket generates a unique cryptographic proof on the blockchain</span>
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
};

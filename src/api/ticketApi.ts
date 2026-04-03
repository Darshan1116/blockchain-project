import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

export const ticketApi = {
  // Auth
  sendOtp: (email: string) => api.post('/auth/send-otp', { email }),
  verifyOtp: (email: string, otp: string) => api.post('/auth/verify-otp', { email, otp }),

  // Events
  createEvent: (data: { name: string, date: string, time: string, location: string, totalTickets: number, price: number }) =>
    api.post('/admin/events', data),
    
  getAdminEvents: () =>
    api.get('/admin/events'),
    
  getAdminEventTickets: (eventId: string) =>
    api.get(`/admin/events/${eventId}/tickets`),
    
  getAvailableEvents: () =>
    api.get('/events/available'),
    
  buyTicket: (eventId: string, quantity: number, userAddress: string) =>
    api.post('/buy-ticket', { eventId, quantity, userAddress }),

  // Legacy/Other
  createTicket: (owner: string, eventName: string, date?: string, time?: string, location?: string) => 
    api.post('/create-ticket', { owner, eventName, date, time, location }),
  
  getTicket: (id: string) => 
    api.get(`/ticket/${id}`),
  
  transferTicket: (ticketId: string, newOwner: string) => 
    api.post('/transfer-ticket', { ticketId, newOwner }),
  
  verifyTicket: (ticketId: string) => 
    api.post('/verify-ticket', { ticketId }),
  
  markUsed: (ticketId: string) => 
    api.post('/mark-used', { ticketId }),
    
  // Mock helper for the prototype to list tickets (since the real contract might not have a list function)
  // In a real app, this would query an indexer or the backend DB
  getMyTickets: (address: string) => 
    api.get(`/my-tickets/${address}`),

  registerKeys: (address: string) =>
    api.post('/keys/register', { address }),

  getPublicKey: (address: string) =>
    api.get(`/keys/${address}`),

  getAllKeys: () =>
    api.get('/admin/all-keys'),

  getAllTicketsAdmin: () =>
    api.get('/admin/all-tickets'),

  clearAllData: () =>
    api.delete('/admin/reset'),
};

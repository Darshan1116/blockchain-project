import React, { useState } from 'react';
import { ticketApi } from '../api/ticketApi';
import { Card, Button, Input } from '../components/UI';
import { ArrowRightLeft, ShieldAlert, ChevronLeft } from 'lucide-react';

export const TransferTicketPage = ({ ticketId, onComplete, onBack }: { ticketId: string; onComplete: () => void; onBack: () => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleTransfer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const formData = new FormData(e.currentTarget);
    const newOwner = formData.get('newOwner') as string;

    try {
      await ticketApi.transferTicket(ticketId, newOwner);
      setSuccess(true);
      setTimeout(onComplete, 2000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-md mx-auto py-20 text-center space-y-4">
        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
          <ArrowRightLeft className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold">Transfer Successful</h2>
        <p className="text-zinc-500">Ownership has been updated on the blockchain.</p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-8">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-zinc-500 hover:text-zinc-900 transition-colors font-medium"
      >
        <ChevronLeft className="w-5 h-5" />
        Back to Ticket
      </button>
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Transfer Ticket</h1>
        <p className="text-zinc-500">Move Ticket #{ticketId} to a new wallet.</p>
      </div>

      <Card className="p-8 space-y-6">
        <div className="bg-amber-50 border border-amber-100 p-4 rounded-xl flex gap-3">
          <ShieldAlert className="text-amber-600 w-5 h-5 shrink-0" />
          <p className="text-xs text-amber-700 leading-relaxed">
            Warning: This action is irreversible. Ensure the recipient address is correct.
          </p>
        </div>

        <form onSubmit={handleTransfer} className="space-y-6">
          <Input label="Recipient Address" name="newOwner" required placeholder="0x..." />
          {error && <p className="text-xs text-red-500 font-medium">{error}</p>}
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onComplete}>Cancel</Button>
            <Button type="submit" className="flex-1" isLoading={loading}>Confirm Transfer</Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

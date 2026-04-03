import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface TicketQRProps {
  ticket: any;
  size?: number;
  isUsed?: boolean;
}

export const TicketQR: React.FC<TicketQRProps> = ({ ticket, size = 160, isUsed = false }) => {
  if (isUsed) {
    return (
      <div 
        style={{ width: size, height: size }}
        className="flex items-center justify-center border-2 border-dashed border-zinc-200 rounded-2xl bg-zinc-50"
      >
        <span className="text-zinc-300 font-bold rotate-[-45deg] text-3xl">VOID</span>
      </div>
    );
  }

  const qrData = JSON.stringify({
    ticketId: ticket.ticketId || ticket.tokenId || ticket.token_id,
    event: ticket.eventName || ticket.event_name,
    owner: ticket.ownerAddress || ticket.owner || ticket.owner_address
  });

  return (
    <div className="bg-white p-4 rounded-2xl shadow-sm border border-zinc-100">
      <QRCodeSVG 
        value={qrData} 
        size={size} 
        level="H"
        includeMargin={false}
      />
    </div>
  );
};

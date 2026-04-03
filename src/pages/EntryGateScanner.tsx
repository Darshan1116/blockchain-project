import React, { useState } from 'react';
import { ticketApi } from '../api/ticketApi';
import { Scan, CheckCircle2, XCircle, ChevronLeft, ShieldCheck, Camera, ExternalLink, Loader2, Navigation } from 'lucide-react';
import { motion } from 'motion/react';
import { QRScanner } from '../components/QRScanner';

const parseCoordinates = (coordString: string): { lat: number, lng: number } | null => {
  if (!coordString) return null;
  
  // Check for Google Maps URL with @lat,lng
  const atMatch = coordString.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };

  // Check for query=lat,lng or q=lat,lng
  const qMatch = coordString.match(/(?:query|q)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };

  // Regex for "13.033776° N, 80.179244° E"
  const regex = /([0-9.]+)\s*°\s*([NS])[\s,]*([0-9.]+)\s*°\s*([EW])/i;
  const match = coordString.match(regex);
  if (match) {
    let lat = parseFloat(match[1]);
    if (match[2].toUpperCase() === 'S') lat = -lat;
    let lng = parseFloat(match[3]);
    if (match[4].toUpperCase() === 'W') lng = -lng;
    return { lat, lng };
  }
  
  // Regex for "13.033776, 80.179244"
  const simpleRegex = /(-?[0-9.]+)\s*,\s*(-?[0-9.]+)/;
  const simpleMatch = coordString.match(simpleRegex);
  if (simpleMatch) {
    return { lat: parseFloat(simpleMatch[1]), lng: parseFloat(simpleMatch[2]) };
  }
  return null;
};

const haversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371e3; // metres
  const phi1 = lat1 * Math.PI/180;
  const phi2 = lat2 * Math.PI/180;
  const deltaPhi = (lat2-lat1) * Math.PI/180;
  const deltaLambda = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(deltaPhi/2) * Math.sin(deltaPhi/2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda/2) * Math.sin(deltaLambda/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c; // in metres
};

export const EntryGateScanner = ({ onBack }: { onBack: () => void }) => {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [verifying, setVerifying] = useState(false);
  const [marking, setMarking] = useState(false);

  const [geoStatus, setGeoStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [geoMessage, setGeoMessage] = useState('');
  const [geoData, setGeoData] = useState<{ userLat: number, userLng: number, eventLat: number, eventLng: number, distance: number } | null>(null);

  const verifyLocation = () => {
    setGeoStatus('loading');
    setGeoMessage('Fetching your location...');
    setGeoData(null);
    
    if (!navigator.geolocation) {
      setGeoStatus('error');
      setGeoMessage('Geolocation is not supported by your browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;
        
        let eventLocationStr = result?.ticket?.event_location || '';
        let eventCoords = parseCoordinates(eventLocationStr);
        
        if (!eventCoords) {
           eventCoords = parseCoordinates('13.033776° N, 80.179244° E');
        }

        if (!eventCoords) {
          setGeoStatus('error');
          setGeoMessage('Could not parse event coordinates.');
          return;
        }

        const distance = haversineDistance(userLat, userLng, eventCoords.lat, eventCoords.lng);
        const allowedRadius = 500; // meters

        setGeoData({
          userLat,
          userLng,
          eventLat: eventCoords.lat,
          eventLng: eventCoords.lng,
          distance: Math.round(distance)
        });

        if (distance <= allowedRadius) {
          setGeoStatus('success');
          setGeoMessage('TICKET VERIFIED – ENTRY ALLOWED');
        } else {
          setGeoStatus('error');
          setGeoMessage('LOCATION INVALID – USER NOT NEAR EVENT');
        }
      },
      (error) => {
        setGeoStatus('error');
        setGeoMessage(`Geolocation error: ${error.message}`);
      },
      { enableHighAccuracy: true }
    );
  };

  const onScanSuccess = async (decodedText: string | null) => {
    if (!decodedText) return;
    
    let cleanId = decodedText;
    try {
      // Try parsing as JSON first
      const data = JSON.parse(decodedText);
      if (data.ticketId) {
        cleanId = data.ticketId;
      }
    } catch (e) {
      // Not JSON, treat as plain string
      cleanId = decodedText.startsWith('#') ? decodedText.slice(1) : decodedText;
    }
    
    setScanning(false);
    setVerifying(true);
    try {
      const res = await ticketApi.verifyTicket(cleanId);
      setResult({ ...res.data, tokenId: cleanId });
    } catch (err) {
      setResult({ error: 'Invalid or non-existent ticket' });
    } finally {
      setVerifying(false);
    }
  };

  const onScanError = (error: any) => {
    const errorMsg = typeof error === 'string' ? error : error?.message || '';
    if (error?.name !== 'NotAllowedError' && !errorMsg.includes('Permission denied')) {
      console.error('Scanner Error:', error);
    }
  };

  const handleConfirmEntry = async () => {
    setMarking(true);
    try {
      await ticketApi.markUsed(result.tokenId);
      setResult((prev: any) => ({ ...prev, used: true, isValid: false }));
    } catch (err) {
      alert('Failed to mark ticket as used');
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-8">
      <div className="flex items-center gap-4">
        <button 
          onClick={onBack}
          className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-full transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-white">Entry Gate Scanner</h1>
          <p className="text-slate-400">Verify ticket authenticity</p>
        </div>
      </div>

      {!scanning && !result && !verifying && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl p-12 flex flex-col items-center gap-8 text-center shadow-xl relative overflow-hidden">
            {/* Decorative background elements */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-1/2 bg-emerald-500/5 blur-[100px] rounded-full pointer-events-none"></div>

            <div className="relative">
              <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl animate-pulse"></div>
              <div className="w-24 h-24 bg-slate-800 border border-slate-700 rounded-full flex items-center justify-center relative z-10">
                <Scan className="w-12 h-12 text-emerald-400" />
              </div>
            </div>
            
            <div className="space-y-2 relative z-10">
              <h3 className="text-2xl font-bold text-white">Ready to Scan</h3>
              <p className="text-slate-400">Position the ticket QR code within the frame.</p>
            </div>
            
            <div className="flex flex-col gap-4 w-full max-w-sm relative z-10">
              <button 
                onClick={() => { setScanning(true); setResult(null); }} 
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl py-4 text-lg font-medium flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-emerald-500/25"
              >
                <Camera className="w-5 h-5" />
                Open Camera
              </button>
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-slate-950 px-4 text-slate-500 font-bold tracking-widest">Or enter manually</span>
            </div>
          </div>

          <div className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl p-6 shadow-xl">
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                onScanSuccess(formData.get('ticketId') as string);
              }}
              className="flex gap-3"
            >
              <input 
                name="ticketId"
                placeholder="Enter Ticket ID (e.g. #123456)"
                className="flex-1 bg-slate-800 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder:text-slate-500"
                required
              />
              <button type="submit" className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-3 rounded-xl font-medium transition-colors">
                Verify
              </button>
            </form>
          </div>
        </motion.div>
      )}

      {verifying && (
        <div className="py-32 flex flex-col items-center justify-center space-y-6">
          <div className="relative">
            <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl animate-pulse"></div>
            <Loader2 className="w-16 h-16 text-emerald-500 animate-spin relative z-10" />
          </div>
          <div className="space-y-2 text-center">
            <h3 className="text-xl font-bold text-white">Verifying Cryptography</h3>
            <p className="text-slate-400 font-mono text-sm">Checking blockchain hash...</p>
          </div>
        </div>
      )}

      {scanning && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl overflow-hidden shadow-2xl relative"
        >
          {/* Animated scanning border overlay */}
          <div className="absolute inset-0 pointer-events-none z-10 border-2 border-emerald-500/30 rounded-2xl">
            <motion.div 
              animate={{ top: ['0%', '100%', '0%'] }}
              transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
              className="absolute left-0 right-0 h-0.5 bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.8)]"
            />
          </div>
          <QRScanner 
            onScan={onScanSuccess} 
            onError={onScanError} 
            onClose={() => setScanning(false)}
          />
          <div className="absolute bottom-6 left-0 right-0 flex justify-center z-20">
            <button 
              onClick={() => setScanning(false)}
              className="bg-slate-800/80 backdrop-blur-md text-white px-6 py-2 rounded-full border border-slate-700 hover:bg-slate-700 transition-colors text-sm font-medium"
            >
              Cancel Scan
            </button>
          </div>
        </motion.div>
      )}

      {result && !verifying && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          {result.error ? (
            <div className="bg-slate-900/90 backdrop-blur-md border border-red-500/30 rounded-2xl p-8 text-center space-y-6 shadow-[0_0_30px_rgba(239,68,68,0.1)] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-red-500"></div>
              <div className="bg-red-500/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
                <XCircle className="w-10 h-10 text-red-500" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-white">Verification Failed</h3>
                <p className="text-red-400 font-medium">{result.error}</p>
                {result.details && <p className="text-sm text-slate-400 mt-2">{result.details}</p>}
              </div>
              <button 
                onClick={() => setResult(null)} 
                className="w-full bg-slate-800 hover:bg-slate-700 text-white rounded-xl py-4 font-medium transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : (
            <div className={`bg-slate-900/90 backdrop-blur-md rounded-2xl p-8 border relative overflow-hidden transition-all duration-500 ${
              result.isValid 
                ? 'border-emerald-500/50 shadow-[0_0_40px_rgba(16,185,129,0.15)]' 
                : 'border-red-500/50 shadow-[0_0_40px_rgba(239,68,68,0.15)]'
            }`}>
              {/* Top border accent */}
              <div className={`absolute top-0 left-0 w-full h-1 ${result.isValid ? 'bg-emerald-500' : 'bg-red-500'}`}></div>

              <div className="flex flex-col items-center text-center space-y-8">
                <div className={`w-24 h-24 rounded-full flex items-center justify-center border-4 ${
                  result.isValid 
                    ? 'bg-emerald-500/10 border-emerald-500/20 shadow-[0_0_30px_rgba(16,185,129,0.3)]' 
                    : 'bg-red-500/10 border-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.3)]'
                }`}>
                  {result.isValid ? <CheckCircle2 className="w-12 h-12 text-emerald-400" /> : <XCircle className="w-12 h-12 text-red-400" />}
                </div>

                <div className="space-y-2">
                  <h3 className="text-3xl font-bold text-white">{result.ticket.eventName}</h3>
                  <div className="inline-flex items-center gap-2 bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
                    <span className="text-xs text-slate-400 uppercase tracking-wider font-bold">Token ID</span>
                    <span className="text-sm text-white font-mono">#{result.tokenId}</span>
                  </div>
                </div>

                {result.blockchain_hash && (
                  <div className="w-full p-5 bg-slate-950/50 rounded-xl text-left space-y-4 border border-slate-800">
                    <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                      <ShieldCheck className={`w-5 h-5 ${result.isValid ? 'text-emerald-500' : 'text-red-500'}`} />
                      <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">Cryptographic Proof</span>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Integrity Hash (SHA-256)</p>
                        <p className="text-xs font-mono text-emerald-400/80 truncate bg-slate-900 p-2 rounded border border-slate-800">{result.blockchain_hash}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">RSA Encrypted Secret</p>
                        <p className="text-xs font-mono text-slate-400 truncate bg-slate-900 p-2 rounded border border-slate-800">{result.encrypted_secret}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="w-full pt-6 border-t border-slate-800">
                  {result.isValid ? (
                    <div className="space-y-6">
                      <div className="inline-block bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-4 py-1 rounded-full text-sm font-bold uppercase tracking-widest">
                        Valid Ticket
                      </div>

                      <div className="space-y-3">
                        <button 
                          onClick={verifyLocation}
                          disabled={geoStatus === 'loading'}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-medium transition-all shadow-[0_0_20px_rgba(79,70,229,0.3)] flex items-center justify-center gap-2 disabled:opacity-70"
                        >
                          {geoStatus === 'loading' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Navigation className="w-5 h-5" />}
                          {geoStatus === 'loading' ? 'Verifying Location...' : 'Verify Geographic Location'}
                        </button>

                        {geoStatus !== 'idle' && (
                          <div className={`p-4 rounded-xl border text-left ${geoStatus === 'success' ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' : geoStatus === 'error' ? 'bg-red-500/10 border-red-500/50 text-red-400' : 'bg-slate-800/50 border-slate-700 text-slate-300'}`}>
                            <p className="text-sm font-bold text-center mb-2">{geoMessage}</p>
                            {geoData && (
                              <div className="text-xs space-y-1 font-mono bg-black/20 p-2 rounded">
                                <p>
                                  Gate: <a href={`https://www.google.com/maps/search/?api=1&query=${geoData.userLat},${geoData.userLng}`} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline">{geoData.userLat.toFixed(6)}, {geoData.userLng.toFixed(6)}</a>
                                </p>
                                <p>
                                  Event: <a href={`https://www.google.com/maps/search/?api=1&query=${geoData.eventLat},${geoData.eventLng}`} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline">{geoData.eventLat.toFixed(6)}, {geoData.eventLng.toFixed(6)}</a>
                                </p>
                                <p className="mt-2 pt-2 border-t border-white/10 font-bold">
                                  Distance: {geoData.distance} meters
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <button 
                        onClick={handleConfirmEntry} 
                        disabled={marking || (geoStatus !== 'success' && geoStatus !== 'idle')}
                        className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-4 rounded-xl font-medium transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] flex items-center justify-center gap-2 disabled:opacity-70"
                      >
                        {marking ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                        {marking ? 'Confirming...' : 'Confirm Entry'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="inline-block bg-red-500/10 text-red-400 border border-red-500/20 px-4 py-1 rounded-full text-sm font-bold uppercase tracking-widest">
                        Access Denied
                      </div>
                      <p className="text-slate-400">This ticket has already been used for entry or is invalid.</p>
                    </div>
                  )}
                </div>

                <button 
                  onClick={() => setResult(null)} 
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white py-4 rounded-xl font-medium transition-colors"
                >
                  Scan Another Ticket
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, RefreshCw } from 'lucide-react';
import { Button } from './UI';

interface QRScannerProps {
  onScan: (data: string | null) => void;
  onError: (error: any) => void;
  onClose?: () => void;
}

const PermissionGuide = () => null; // Removed as per user request

export const QRScanner: React.FC<QRScannerProps> = ({ 
  onScan, 
  onError,
  onClose,
}) => {
  const [cameras, setCameras] = useState<any[]>([]);
  const [currentCameraIndex, setCurrentCameraIndex] = useState(0);
  const [isStarted, setIsStarted] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const qrCodeRef = useRef<Html5Qrcode | null>(null);
  const containerId = "reader-container";

  useEffect(() => {
    const init = async () => {
      try {
        // Try to get cameras first
        const devices = await Html5Qrcode.getCameras();
        setCameras(devices);
        if (devices.length > 0) {
          startScanner();
        } else {
          // If no cameras found, try starting with constraints anyway
          startScanner();
        }
      } catch (err: any) {
        if (err.name !== 'NotAllowedError' && !err?.message?.includes('Permission denied') && err !== 'Permission denied') {
          console.error("Initial camera load failed", err);
        }
        // If it's a permission error, we'll handle it in startScanner
        startScanner();
      }
    };
    init();
  }, []);

  const stopScanner = async () => {
    if (qrCodeRef.current && qrCodeRef.current.isScanning) {
      try {
        await qrCodeRef.current.stop();
        setIsStarted(false);
      } catch (err) {
        console.error("Failed to stop scanner", err);
      }
    }
  };

  const startScanner = async () => {
    try {
      setInitError(null);
      setShowGuide(false);
      
      if (!qrCodeRef.current) {
        qrCodeRef.current = new Html5Qrcode(containerId);
      }

      const config = { 
        fps: 15, 
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
        videoConstraints: {
          focusMode: "continuous",
          whiteBalanceMode: "continuous",
          exposureMode: "continuous"
        }
      };

      const tryStart = async (cameraIdOrConfig: any) => {
        await qrCodeRef.current!.start(
          cameraIdOrConfig, 
          config, 
          (decodedText) => {
            onScan(decodedText);
            stopScanner();
          },
          () => {} 
        );
      };

      try {
        if (cameras.length > 0) {
          await tryStart(cameras[currentCameraIndex].id);
        } else {
          await tryStart({ facingMode: "environment" });
        }
      } catch (e1) {
        try {
          await tryStart({ facingMode: "user" });
        } catch (e2) {
          const devices = await Html5Qrcode.getCameras();
          if (devices && devices.length > 0) {
            setCameras(devices);
            await tryStart(devices[0].id);
          } else {
            throw new Error("No cameras found on this device.");
          }
        }
      }
      
      setIsStarted(true);
    } catch (err: any) {
      if (err.name !== 'NotAllowedError' && !err?.message?.includes('Permission denied') && err !== 'Permission denied') {
        console.error("Scanner Start Error:", err);
      }
      let message = err.message || "Could not start camera";
      
      if (err.name === 'NotAllowedError' || (typeof err === 'string' && err.includes("Permission denied"))) {
        message = "Camera permission was denied by the browser. Please allow camera access in your browser settings.";
        setShowGuide(true);
      } else if (err.name === 'NotFoundError') {
        message = "No camera was found on this device.";
      } else if (err.name === 'NotReadableError') {
        message = "Camera is already in use by another app (Zoom, Teams, etc).";
      }
      
      setInitError(message);
      onError(err);
    }
  };

  const switchCamera = async () => {
    if (cameras.length < 2) return;
    await stopScanner();
    const nextIndex = (currentCameraIndex + 1) % cameras.length;
    setCurrentCameraIndex(nextIndex);
    // The useEffect or a manual call will restart it
  };

  useEffect(() => {
    if (currentCameraIndex > 0) {
      startScanner();
    }
  }, [currentCameraIndex]);

  const handleGrantPermission = async () => {
    try {
      setInitError(null);
      await navigator.mediaDevices.getUserMedia({ video: true });
      const devices = await Html5Qrcode.getCameras();
      setCameras(devices);
      startScanner();
    } catch (err: any) {
      if (err.name !== 'NotAllowedError' && !err?.message?.includes('Permission denied') && err !== 'Permission denied') {
        console.error("Manual permission request failed", err);
      }
      setInitError("Permission denied. Please allow camera access in your browser settings.");
      setShowGuide(true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative w-full max-w-[400px] mx-auto overflow-hidden rounded-3xl border-4 border-zinc-900 shadow-2xl bg-black aspect-square flex items-center justify-center">
        <div id={containerId} className="w-full h-full"></div>
        
        {!isStarted && !initError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white gap-4 bg-zinc-900">
            <RefreshCw className="w-8 h-8 animate-spin text-zinc-500" />
            <p className="text-sm font-medium">Initializing Camera...</p>
          </div>
        )}

        {initError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center gap-4 bg-zinc-900 overflow-y-auto">
            <Camera className="w-10 h-10 text-red-500 shrink-0" />
            <div className="space-y-1">
              <p className="font-bold text-red-500">Camera Error</p>
              <p className="text-xs text-zinc-400">{initError}</p>
            </div>
            
            <div className="flex flex-col gap-3 w-full pt-4">
              <p className="text-xs text-zinc-400 bg-zinc-800/50 p-3 rounded-lg border border-zinc-700/50">
                Camera access is blocked in this preview. <br/><br/>
                To test the flow now, you can close this and use the <strong>"Or enter manually"</strong> field below.<br/><br/>
                To use the real camera, click the <strong>Open in New Tab</strong> icon (a square with an arrow pointing up-right) at the very top right of the AI Studio interface.
              </p>
              <Button 
                variant="outline" 
                onClick={switchCamera} 
                className="border-zinc-700 text-zinc-400 hover:bg-zinc-800 py-2 text-xs flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Switch Camera
              </Button>
            </div>
          </div>
        )}

        {isStarted && cameras.length > 1 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
            <Button 
              variant="secondary" 
              onClick={switchCamera}
              className="bg-black/50 backdrop-blur-md border-white/20 text-white text-xs py-2 px-4 rounded-full flex items-center gap-2 hover:bg-black/70"
            >
              <RefreshCw className="w-3 h-3" />
              Switch Camera
            </Button>
          </div>
        )}

        {isStarted && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 border-2 border-emerald-500 rounded-2xl">
              <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-emerald-500 rounded-tl-lg" />
              <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-emerald-500 rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-emerald-500 rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-emerald-500 rounded-br-lg" />
              <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.5)] animate-scan" />
            </div>
          </div>
        )}
      </div>

      <style>{`
        #reader-container video {
          width: 100% !important;
          height: 100% !important;
          object-fit: cover !important;
        }
        @keyframes scan {
          0% { top: 0%; }
          100% { top: 100%; }
        }
        .animate-scan {
          position: absolute;
          animation: scan 2s linear infinite;
        }
      `}</style>
    </div>
  );
};

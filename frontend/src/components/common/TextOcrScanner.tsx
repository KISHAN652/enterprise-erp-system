import React, { useEffect, useRef, useState } from 'react';
import Tesseract from 'tesseract.js';
import { Camera, X, AlertCircle, RefreshCw, Check, Type, Layers } from 'lucide-react';

interface TextOcrScannerProps {
  onScanSuccess: (decodedText: string, category: string) => void;
  onClose: () => void;
}

interface CameraDevice {
  id: string;
  label: string;
}

const CATEGORIES = [
  { value: 'ALL', label: 'All Categories (બધી કેટેગરી)' },
  { value: 'ELCB', label: 'ELCB' },
  { value: 'STABILIZER', label: 'STABILIZER' },
  { value: 'INVERTER', label: 'INVERTER' },
  { value: 'ONLINE UPS', label: 'ONLINE UPS' },
  { value: 'BATTERY', label: 'BATTERY' },
  { value: 'LED', label: 'LED' }
];

export const TextOcrScanner: React.FC<TextOcrScannerProps> = ({
  onScanSuccess,
  onClose
}) => {
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [recognizedText, setRecognizedText] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // 1. Get available camera devices
  useEffect(() => {
    navigator.mediaDevices.enumerateDevices()
      .then((devices) => {
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        if (videoDevices.length > 0) {
          const formatted = videoDevices.map((d, index) => ({
            id: d.deviceId,
            label: d.label || `Camera ${index + 1}`
          }));
          setCameras(formatted);

          // Select rear camera by default if present
          const rearCamera = formatted.find(
            c => c.label.toLowerCase().includes('back') ||
                 c.label.toLowerCase().includes('rear') ||
                 c.label.toLowerCase().includes('environment')
          );
          setSelectedCameraId(rearCamera ? rearCamera.id : formatted[0].id);
        } else {
          setPermissionError("No camera input devices found.");
          setIsInitializing(false);
        }
      })
      .catch((err) => {
        setPermissionError("Error enumerating camera devices: " + err.message);
        setIsInitializing(false);
      });
  }, []);

  // 2. Start camera stream
  useEffect(() => {
    if (!selectedCameraId) return;

    setIsInitializing(true);
    // Stop any existing stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }

    const constraints = {
      video: {
        deviceId: { exact: selectedCameraId },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    };

    navigator.mediaDevices.getUserMedia(constraints)
      .then((stream) => {
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsInitializing(false);
        setPermissionError(null);
      })
      .catch((err) => {
        setPermissionError("Camera Access Denied or Busy. Please check system permissions.");
        setIsInitializing(false);
      });

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [selectedCameraId]);

  // 3. Capture frame and run OCR
  const captureAndScanText = async () => {
    if (!videoRef.current || isScanning) return;

    setIsScanning(true);
    setScanProgress(0);
    setStatusMsg('Capturing frame...');

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error("Could not create canvas context.");
      }

      // Draw the current video frame on the canvas
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Extract raw image URL from canvas
      const imageSrc = canvas.toDataURL('image/jpeg');

      setStatusMsg('Starting OCR engine...');

      const result = await Tesseract.recognize(
        imageSrc,
        'eng',
        {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              const pct = Math.round(m.progress * 100);
              setScanProgress(pct);
              setStatusMsg(`Analyzing characters: ${pct}%`);
            }
          }
        }
      );

      const rawText = result.data.text;
      
      // Clean up text: extract alphanumeric words that look like serial numbers
      const words = rawText
        .replace(/[^a-zA-Z0-9-\s]/g, '') // remove special chars except spaces/hyphens
        .split(/\s+/)
        .map(w => w.trim())
        .filter(w => w.length >= 3);

      const bestCandidates = words.filter(w => /[0-9]/.test(w) && /[a-zA-Z]/.test(w));
      const fallbackCandidates = words.filter(w => /^[a-zA-Z0-9-]+$/.test(w));

      const finalGuess = bestCandidates.length > 0 
        ? bestCandidates[0] 
        : (fallbackCandidates.length > 0 ? fallbackCandidates[0] : rawText.trim().split('\n')[0]);

      if (finalGuess && finalGuess.length > 2) {
        setRecognizedText(finalGuess.toUpperCase());
        setIsEditing(true);
      } else {
        setRecognizedText('');
        alert("Could not clearly read any Serial or Mfg numbers. Please type manually or align camera closer to the text.");
      }
    } catch (err: any) {
      alert("Scan failed: " + err.message);
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirm = () => {
    if (recognizedText.trim()) {
      onScanSuccess(recognizedText.trim(), selectedCategory);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-[#13111c] border border-[#2d283c] rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl relative flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-[#1c1924] border-b border-[#2d283c] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl">
              <Type className="w-5 h-5" />
            </span>
            <div className="text-left">
              <h3 className="text-sm font-extrabold text-white">Live OCR Scanner</h3>
              <p className="text-[10px] text-slate-400 font-mono">Scan printed Serial or Mfg Numbers directly</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-[#2d283c] rounded-xl text-slate-400 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex-1 flex flex-col min-h-0 space-y-4">
          
          {permissionError ? (
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl flex items-start gap-2.5 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold">Camera Permission Required</h4>
                <p className="mt-1 leading-relaxed text-slate-300">{permissionError}</p>
              </div>
            </div>
          ) : isEditing ? (
            /* Editing / Confirmation view */
            <div className="space-y-4 text-left animate-in zoom-in-95 duration-200">
              <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl space-y-1">
                <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Recognized Text Results</span>
                <p className="text-xs text-slate-300">Review, select category, and make corrections below if needed.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 tracking-wide font-mono uppercase flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-indigo-400" />
                    Product Category
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full bg-[#1c1924] border border-[#2d283c] rounded-xl px-3 py-3 text-white text-sm outline-none focus:border-indigo-500"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 tracking-wide font-mono uppercase">Detected Serial / Mfg No</label>
                  <input
                    type="text"
                    value={recognizedText}
                    onChange={(e) => setRecognizedText(e.target.value.toUpperCase())}
                    className="w-full bg-[#1c1924] border border-[#2d283c] rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-emerald-500 font-mono tracking-wider uppercase font-bold"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="flex-1 py-3 bg-[#1c1924] hover:bg-[#2d283c] border border-[#2d283c] text-white font-bold text-xs rounded-xl transition-all cursor-pointer text-center"
                >
                  Scan Again
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all shadow-lg shadow-emerald-600/10 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  Confirm & Search
                </button>
              </div>
            </div>
          ) : (
            /* Active Live Camera Scanner View */
            <div className="flex-1 flex flex-col min-h-0 space-y-4">
              
              {/* Category selector on camera view */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase font-mono tracking-wider flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-indigo-400" /> Target Category:
                  </span>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full bg-[#1c1924] border border-[#2d283c] rounded-lg px-2.5 py-1.5 text-slate-200 text-xs outline-none focus:border-indigo-500"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>

                {cameras.length > 1 && (
                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase font-mono tracking-wider">Select Source:</span>
                    <select
                      value={selectedCameraId}
                      onChange={(e) => setSelectedCameraId(e.target.value)}
                      className="w-full bg-[#1c1924] border border-[#2d283c] rounded-lg px-2.5 py-1.5 text-slate-200 text-xs outline-none focus:border-indigo-500"
                    >
                      {cameras.map(c => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Viewport Card */}
              <div className="relative flex-1 bg-black rounded-2xl overflow-hidden border border-[#2d283c] min-h-[220px] max-h-[360px] flex items-center justify-center">
                
                {isInitializing && (
                  <div className="absolute inset-0 bg-slate-950/90 z-10 flex flex-col items-center justify-center text-slate-400 gap-3">
                    <RefreshCw className="w-8 h-8 animate-spin text-indigo-400" />
                    <span className="text-xs font-medium">Powering up camera...</span>
                  </div>
                )}

                {isScanning && (
                  <div className="absolute inset-0 bg-slate-950/80 z-10 flex flex-col items-center justify-center text-white gap-3 p-6 text-center">
                    <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
                    <span className="text-xs font-bold text-emerald-400">{statusMsg}</span>
                    <div className="w-full max-w-[200px] bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
                      <div className="bg-emerald-500 h-full transition-all duration-300" style={{ width: `${scanProgress}%` }} />
                    </div>
                  </div>
                )}

                {/* Live Video element */}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                {/* Targeting Box Overlay */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
                  <div className="w-[85%] h-[40%] max-w-[340px] max-h-[120px] border-2 border-emerald-500/50 rounded-2xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]">
                    {/* Corner accents */}
                    <div className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t-4 border-l-4 border-emerald-400 rounded-tl" />
                    <div className="absolute -top-1.5 -right-1.5 w-4 h-4 border-t-4 border-r-4 border-emerald-400 rounded-tr" />
                    <div className="absolute -bottom-1.5 -left-1.5 w-4 h-4 border-b-4 border-l-4 border-emerald-400 rounded-bl" />
                    <div className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b-4 border-r-4 border-emerald-400 rounded-br" />
                    {/* Moving Laser line */}
                    <div className="absolute left-2 right-2 h-0.5 bg-emerald-400/80 shadow-[0_0_8px_#34d399] animate-pulse top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                {/* Helper text overlay */}
                <div className="absolute bottom-3 left-0 right-0 text-center pointer-events-none z-5">
                  <span className="bg-slate-900/80 text-[10px] text-slate-300 font-bold px-3 py-1.5 rounded-full border border-slate-800">
                    Align text inside box & click Capture below
                  </span>
                </div>
              </div>

              {/* Capture Trigger */}
              <button
                type="button"
                onClick={captureAndScanText}
                disabled={isInitializing || isScanning}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all active:scale-95 cursor-pointer disabled:bg-slate-800 disabled:from-slate-800 disabled:to-slate-800 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                Capture & Scan Written Text
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

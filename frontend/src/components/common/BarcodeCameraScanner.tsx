import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, AlertCircle, Sparkles, RefreshCw, RefreshCw as LoopIcon } from 'lucide-react';

interface BarcodeCameraScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

interface CameraDevice {
  id: string;
  label: string;
}

export const BarcodeCameraScanner: React.FC<BarcodeCameraScannerProps> = ({
  onScanSuccess,
  onClose
}) => {
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const qrRef = useRef<Html5Qrcode | null>(null);
  const elementId = "camera-barcode-reader-viewport";

  // Fetch list of available cameras
  useEffect(() => {
    Html5Qrcode.getCameras()
      .then((devices) => {
        if (devices && devices.length > 0) {
          const formattedDevices = devices.map(d => ({
            id: d.id,
            label: d.label || `Camera ${devices.indexOf(d) + 1}`
          }));
          setCameras(formattedDevices);
          
          // Try to select a back/rear camera by default if it exists
          const backCam = formattedDevices.find(
            c => c.label.toLowerCase().includes('back') || 
                 c.label.toLowerCase().includes('rear') || 
                 c.label.toLowerCase().includes('environment') ||
                 c.label.toLowerCase().includes('droidcam') ||
                 c.label.toLowerCase().includes('iriun')
          );
          
          if (backCam) {
            setSelectedCameraId(backCam.id);
          } else {
            setSelectedCameraId(formattedDevices[0].id);
          }
        }
      })
      .catch((err) => {
        console.warn("Could not retrieve camera list initially:", err);
      });
  }, []);

  // Initialize and run the scanner when the selected camera changes
  useEffect(() => {
    let isMounted = true;
    setIsInitializing(true);

    const timer = setTimeout(async () => {
      if (!isMounted) return;

      try {
        // Clean up previous instance if exists
        if (qrRef.current) {
          if (qrRef.current.isScanning) {
            await qrRef.current.stop();
          }
          try {
            qrRef.current.clear();
          } catch (e) {
            // Keep quiet
          }
          qrRef.current = null;
        }

        const html5Qrcode = new Html5Qrcode(elementId);
        qrRef.current = html5Qrcode;

        // Configuration object for high speed barcode scanning
        const config = {
          fps: 20,
          qrbox: (width: number, height: number) => {
            const boxWidth = Math.min(width * 0.85, 320);
            const boxHeight = Math.min(height * 0.45, 140);
            return { width: boxWidth, height: boxHeight };
          },
          aspectRatio: 1.777778
        };

        const scanSuccessCallback = (decodedText: string) => {
          onScanSuccess(decodedText);
        };

        const scanFailureCallback = () => {
          // Silent scan failure to avoid console flooding during focus search
        };

        // Determine whether to use selected ID or fallback to default facing mode
        if (selectedCameraId) {
          await html5Qrcode.start(
            selectedCameraId,
            config,
            scanSuccessCallback,
            scanFailureCallback
          );
        } else {
          await html5Qrcode.start(
            { facingMode: "environment" },
            config,
            scanSuccessCallback,
            scanFailureCallback
          );
        }

        if (isMounted) {
          setIsInitializing(false);
          setPermissionError(null);
        }
      } catch (err) {
        if (isMounted) {
          console.error("Camera access/initialization failed:", err);
          setPermissionError(
            "Could not open the selected camera lens. Please ensure camera permissions are active in your browser or that the camera is not being occupied by another program."
          );
          setIsInitializing(false);
        }
      }
    }, 450);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      if (qrRef.current) {
        const scanner = qrRef.current;
        if (scanner.isScanning) {
          scanner.stop().then(() => {
            try {
              scanner.clear();
            } catch (e) {
              // Ignore clean errors
            }
          }).catch(err => {
            console.error("Error stopping scanner during cleanup:", err);
          });
        }
      }
    };
  }, [selectedCameraId, onScanSuccess]);

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 w-full max-w-md overflow-hidden shadow-2xl relative">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-blue-400 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">Live Camera QR Code Scanner</span>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Selector (Visible if multiple cameras are detected) */}
        {cameras.length > 1 && (
          <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800/60 flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex-shrink-0">Select Camera Source:</span>
            <select
              value={selectedCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              className="flex-1 bg-slate-950 text-slate-200 border border-slate-800 rounded-lg px-2.5 py-1 text-xs outline-none focus:border-blue-500 transition-all font-sans"
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Viewport Area */}
        <div className="relative bg-slate-900 aspect-video flex flex-col items-center justify-center overflow-hidden">
          
          {/* Main Scanner DOM Target */}
          <div id={elementId} className="w-full h-full" />

          {/* Overlay loading state */}
          {isInitializing && (
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center space-y-3 z-10">
              <RefreshCw className="w-8 h-8 text-blue-500 animate-spin" />
              <p className="text-xs font-semibold text-slate-400">Activating Selected Camera Feed...</p>
            </div>
          )}

          {/* Overlay Error state */}
          {permissionError && (
            <div className="absolute inset-0 bg-slate-950 p-6 flex flex-col items-center justify-center text-center space-y-4 z-10">
              <AlertCircle className="w-10 h-10 text-rose-500" />
              <div>
                <p className="text-xs font-bold text-slate-200">Camera Feed Blocked</p>
                <p className="text-[10px] text-slate-400 mt-1 max-w-xs">{permissionError}</p>
              </div>
              <div className="flex flex-col gap-2 w-full max-w-xs">
                <button
                  type="button"
                  onClick={() => {
                    // Try to toggle back to environment fallback or restart
                    setSelectedCameraId('');
                    setPermissionError(null);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold rounded-xl transition-all"
                >
                  Retry Default Camera
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold rounded-xl transition-all"
                >
                  Go Back to Manual Entry
                </button>
              </div>
            </div>
          )}

          {/* Scanning Box Outline Overlay when running */}
          {!isInitializing && !permissionError && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-[85%] h-[45%] max-w-[320px] max-h-[140px] border-2 border-dashed border-blue-500 rounded-xl relative flex items-center justify-center">
                {/* Visual Laser Guide Line */}
                <div className="absolute w-[94%] h-[2px] bg-red-500 top-1/2 left-[3%] -translate-y-1/2 shadow-[0_0_8px_rgba(239,68,68,0.8)] animate-bounce" />
                
                {/* Helper text overlay */}
                <div className="absolute bottom-2 text-[9px] font-bold tracking-wider text-blue-400 uppercase bg-slate-950/80 px-2 py-0.5 rounded-md">
                  Align QR Code Inside Frame
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Help / Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-900 text-center space-y-2">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>Smart Auto-Detection Active</span>
          </p>
          <div className="text-[10px] text-slate-400 space-y-1 text-left px-1">
            <p className="font-semibold text-blue-400 text-center mb-1">💡 Mobile Camera Desktop connection tips:</p>
            <ul className="list-disc pl-3.5 space-y-0.5 text-[9px] text-slate-400">
              <li>Open this ERP directly on your mobile browser (<span className="text-slate-300 font-mono select-all">ais-pre-...</span>) for instant portable scanning!</li>
              <li>Or install free apps like <span className="text-indigo-400 font-semibold">DroidCam</span> or <span className="text-indigo-400 font-semibold">Iriun Webcam</span> on your phone and PC, connect via USB, and select it from the dropdown above!</li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
};

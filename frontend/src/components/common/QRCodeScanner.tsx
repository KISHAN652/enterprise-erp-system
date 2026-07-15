import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, AlertCircle, Sparkles, RefreshCw, Upload, Image, QrCode } from 'lucide-react';

interface QRCodeScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
}

interface CameraDevice {
  id: string;
  label: string;
}

export const QRCodeScanner: React.FC<QRCodeScannerProps> = ({
  onScanSuccess,
  onClose
}) => {
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [manualPid, setManualPid] = useState('');
  const qrRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const elementId = "camera-qr-reader-viewport";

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
        } else {
          setPermissionError("No camera input devices found.");
          setIsInitializing(false);
        }
      })
      .catch((err) => {
        console.warn("Could not retrieve camera list initially:", err);
        setPermissionError("Error checking camera devices: " + err.message);
        setIsInitializing(false);
      });
  }, []);

  // Initialize and run the scanner when the selected camera changes
  useEffect(() => {
    if (!selectedCameraId) return;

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

        // Configuration object for QR scanning (square area)
        const config = {
          fps: 20,
          qrbox: (width: number, height: number) => {
            const size = Math.min(width * 0.7, height * 0.7, 250);
            return { width: size, height: size };
          },
          aspectRatio: 1.0
        };

        const scanSuccessCallback = (decodedText: string) => {
          onScanSuccess(decodedText);
        };

        const scanFailureCallback = () => {
          // Silent scan failure to avoid console flooding during focus search
        };

        await html5Qrcode.start(
          selectedCameraId,
          config,
          scanSuccessCallback,
          scanFailureCallback
        );

        if (isMounted) {
          setIsInitializing(false);
          setPermissionError(null);
        }
      } catch (err) {
        if (isMounted) {
          console.error("Camera access/initialization failed:", err);
          setPermissionError(
            "Could not open the selected camera lens. Please ensure camera permissions are active in your browser."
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

  // Handle local image file upload & scan
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);

    try {
      // Stop the camera if it's scanning
      if (qrRef.current && qrRef.current.isScanning) {
        await qrRef.current.stop();
      }

      // Create a temporary Html5Qrcode instance for decoding
      const tempScanner = new Html5Qrcode(elementId);
      const decodedText = await tempScanner.scanFile(file, true);
      
      setIsUploading(false);
      onScanSuccess(decodedText);
    } catch (err) {
      console.error("QR Code Image Scan Error:", err);
      setUploadError("Could not read any QR code from this image. Please make sure the QR code is clear, bright, and completely visible.");
      setIsUploading(false);

      // Restart camera
      if (selectedCameraId && qrRef.current) {
        try {
          const config = {
            fps: 20,
            qrbox: (width: number, height: number) => {
              const size = Math.min(width * 0.7, height * 0.7, 250);
              return { width: size, height: size };
            },
            aspectRatio: 1.0
          };
          await qrRef.current.start(
            selectedCameraId,
            config,
            onScanSuccess,
            () => {}
          );
        } catch (reCamErr) {
          console.error("Failed to restart camera stream:", reCamErr);
        }
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 w-full max-w-md overflow-hidden shadow-2xl relative flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-indigo-400 animate-pulse" />
            <span className="text-sm font-bold uppercase tracking-wider text-slate-200">Scan QR Code (QR કોડ સ્કેનર)</span>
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
        {cameras.length > 1 && !permissionError && (
          <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800/60 flex items-center gap-2 flex-shrink-0">
            <Camera className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex-shrink-0">Lens Source:</span>
            <select
              value={selectedCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              className="flex-1 bg-slate-950 text-slate-200 border border-slate-800 rounded-lg px-2.5 py-1 text-xs outline-none focus:border-indigo-500 transition-all font-sans"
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
        <div className="relative bg-slate-900 aspect-square w-full max-w-md flex flex-col items-center justify-center overflow-hidden flex-shrink-0">
          
          {/* Main Scanner DOM Target */}
          <div id={elementId} className="w-full h-full" />

          {/* Overlay loading state */}
          {isInitializing && !permissionError && (
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center space-y-3 z-10">
              <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
              <p className="text-xs font-semibold text-slate-400">Initializing camera feed...</p>
            </div>
          )}

          {/* Overlay Error state */}
          {permissionError && (
            <div className="absolute inset-0 bg-slate-950 p-6 flex flex-col items-center justify-center text-center space-y-4 z-10">
              <AlertCircle className="w-10 h-10 text-rose-500" />
              <div>
                <p className="text-xs font-bold text-slate-200">Camera Access Issue</p>
                <p className="text-[10px] text-slate-400 mt-1 max-w-xs">{permissionError}</p>
              </div>
              <div className="flex flex-col gap-2 w-full max-w-xs">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCameraId('');
                    setPermissionError(null);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold rounded-xl transition-all"
                >
                  Retry Camera
                </button>
              </div>
            </div>
          )}

          {/* Scanning Box Outline Overlay when running */}
          {!isInitializing && !permissionError && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-[70%] h-[70%] max-w-[250px] max-h-[250px] border-2 border-dashed border-indigo-500 rounded-2xl relative flex items-center justify-center">
                {/* Visual Laser Guide Line */}
                <div className="absolute w-[90%] h-[2px] bg-indigo-500 top-1/2 left-[5%] -translate-y-1/2 shadow-[0_0_8px_rgba(99,102,241,0.8)] animate-bounce" />
                
                {/* Helper text overlay */}
                <div className="absolute bottom-3 text-[9px] font-bold tracking-wider text-indigo-400 uppercase bg-slate-950/80 px-2 py-0.5 rounded-md">
                  Align QR Code Inside Box
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Local File Upload Section */}
        <div className="p-5 border-t border-slate-900 bg-slate-950 flex flex-col gap-3.5 flex-1 overflow-y-auto">
          {/* Manual ID Input */}
          <div className="flex flex-col gap-1.5 text-left">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Or Enter Product ID (pid) / Unit ID Manually (મેન્યુઅલ ID દાખલ કરો):</span>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (manualPid.trim()) {
                onScanSuccess(manualPid.trim());
              }
            }} className="flex gap-2">
              <input
                type="text"
                placeholder="Enter PID (e.g. pid-6f9unti2)"
                value={manualPid}
                onChange={(e) => setManualPid(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500 transition-all font-mono uppercase"
              />
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer"
              >
                Verify
              </button>
            </form>
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-900"></div>
            <span className="flex-shrink mx-3 text-[9px] text-slate-500 font-bold uppercase tracking-widest">Or Upload File</span>
            <div className="flex-grow border-t border-slate-900"></div>
          </div>

          <div className="border border-dashed border-slate-800 hover:border-indigo-500/70 rounded-2xl p-4 transition-colors text-center relative group">
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept="image/*"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              title="Upload QR Code Image"
            />
            <div className="flex flex-col items-center justify-center gap-2">
              {isUploading ? (
                <>
                  <RefreshCw className="w-6 h-6 text-indigo-400 animate-spin" />
                  <span className="text-xs font-bold text-slate-300">Scanning Image File...</span>
                </>
              ) : (
                <>
                  <div className="p-2 bg-indigo-950/40 text-indigo-400 rounded-xl group-hover:scale-105 transition-transform">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-200">Upload QR Code Image</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">Click or drag image file to scan (ગેલરીમાંથી ફોટો અપલોડ કરો)</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {uploadError && (
            <div className="p-3 bg-rose-950/40 border border-rose-900/50 rounded-xl flex items-start gap-2 text-rose-300 text-[10px] font-medium font-sans">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-400" />
              <span>{uploadError}</span>
            </div>
          )}

          <div className="text-[10px] text-slate-400 space-y-1 bg-slate-900/40 p-3 rounded-xl font-sans">
            <p className="font-semibold text-indigo-400 text-center mb-1">💡 Tips & Info:</p>
            <ul className="list-disc pl-3.5 space-y-1 text-[9px] text-slate-500">
              <li>You can capture a photo of the QR code using your phone camera and upload it here!</li>
              <li>Scanning a Product QR Code will instantly fetch its specifications, stock status, and details of all customers who purchased it.</li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
};

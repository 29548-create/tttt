
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";

// --- Icon Components ---

const CameraIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path>
        <circle cx="12" cy="13" r="3"></circle>
    </svg>
);

const CameraOffIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <line x1="1" y1="1" x2="23" y2="23"></line>
        <path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3l2.5-3h6L17 6h3a2 2 0 0 1 2 2v7.5"></path>
        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"></path>
    </svg>
);

const ScienceIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M14.5 2H9.5a2 2 0 0 0-2 2v1.4a.5.5 0 0 1-.3.45L4.9 7.1a2 2 0 0 0-1.4 1.8v8.6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.6a2 2 0 0 0-1.4-1.8L16.8 5.85a.5.5 0 0 1-.3-.45V4a2 2 0 0 0-2-2Z"></path><line x1="8" y1="16" x2="16" y2="16"></line>
    </svg>
);

const UserScanIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
        <path d="M18 8.1V3H6v5.1" />
        <path d="M12 18.1V21" />
        <path d="M6 15H3v-3" />
        <path d="M18 15h3v-3" />
        <path d="M21 12h-3" />
        <path d="M6 12H3" />
    </svg>
);


const VideoPlaceholderIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="m22 8-6 4 6 4V8Z"></path>
        <rect width="14" height="12" x="2" y="6" rx="2" ry="2"></rect>
    </svg>
);

const AlertTriangleIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
        <line x1="12" x2="12" y1="9" y2="13"></line>
        <line x1="12" x2="12.01" y1="17" y2="17"></line>
    </svg>
);

type AnalysisMode = 'material' | 'face';

// --- Main Application Component ---

const App: React.FC = () => {
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isCameraOn, setIsCameraOn] = useState<boolean>(false);
    const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
    const [analysisMode, setAnalysisMode] = useState<AnalysisMode | null>(null);
    const [analysisResult, setAnalysisResult] = useState<string | null>(null);
    const [isLoadingAnalysis, setIsLoadingAnalysis] = useState<boolean>(false);
    
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null); // For capturing frames
    const overlayCanvasRef = useRef<HTMLCanvasElement>(null); // For drawing boxes
    const analysisIntervalRef = useRef<number | null>(null);
    const faceDetectionIntervalRef = useRef<number | null>(null);

    const analyzeMaterialFrame = useCallback(async () => {
        if (!videoRef.current || !canvasRef.current || !isCameraOn) return;

        setIsLoadingAnalysis(true);
        setError(null);

        const video = videoRef.current;
        const canvas = canvasRef.current;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        if (!context) {
            setError('Could not get canvas context.');
            setIsLoadingAnalysis(false);
            return;
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        const base64Data = dataUrl.split(',')[1];

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        { inlineData: { mimeType: 'image/jpeg', data: base64Data } },
                        { text: 'Identify the objects in this image and what materials they are made of. Be concise and use bullet points.' }
                    ]
                },
            });
            setAnalysisResult(response.text);
        } catch (err) {
            console.error("Gemini API error (Material):", err);
            setAnalysisResult('Could not analyze the image. Please try again.');
        } finally {
            setIsLoadingAnalysis(false);
        }
    }, [isCameraOn]);

    const analyzeFaceFrame = useCallback(async (faceImageData: string) => {
        if (!isCameraOn) return;
        setIsLoadingAnalysis(true);
        setError(null);

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        { inlineData: { mimeType: 'image/jpeg', data: faceImageData } },
                        { text: "Analyze the face in this image. Estimate the gender, age range (e.g., young adult, middle-aged), and primary emotion being expressed. Present the result as a simple list." }
                    ]
                },
            });
            setAnalysisResult(response.text);
        } catch (err) {
            console.error("Gemini API error (Face):", err);
            setAnalysisResult('Could not analyze the face. Please try again.');
        } finally {
            setIsLoadingAnalysis(false);
        }
    }, [isCameraOn]);


    const detectFaces = useCallback(async () => {
        if (!videoRef.current || !('FaceDetector' in window)) {
            if (!('FaceDetector' in window)) {
                setError("Face detection is not supported by your browser.");
                stopAnalysis();
            }
            return;
        }

        const video = videoRef.current;
        const overlay = overlayCanvasRef.current;
        if (!overlay) return;

        const faceDetector = new (window as any).FaceDetector({ fastMode: true });
        
        try {
            const faces = await faceDetector.detect(video);
            
            const ctx = overlay.getContext('2d');
            if (!ctx) return;

            overlay.width = video.videoWidth;
            overlay.height = video.videoHeight;
            
            ctx.clearRect(0, 0, overlay.width, overlay.height);

            if (faces.length > 0) {
                faces.forEach((face: { boundingBox: DOMRectReadOnly; }) => {
                    const bb = face.boundingBox;
                    // Flip horizontally for mirrored video
                    const mirroredX = overlay.width - bb.x - bb.width;
                    
                    const x = mirroredX;
                    const y = bb.y;
                    const width = bb.width;
                    const height = bb.height;
                    const cornerLength = Math.min(width, height) * 0.2;
                    const lineWidth = 6;

                    // Create a gradient for the stroke
                    const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
                    gradient.addColorStop(0, '#00FFFF'); // Cyan
                    gradient.addColorStop(0.5, '#9400D3'); // DarkViolet
                    gradient.addColorStop(1, '#FF00FF'); // Magenta

                    ctx.strokeStyle = gradient;
                    ctx.lineWidth = lineWidth;
                    ctx.shadowColor = '#9400D3';
                    ctx.shadowBlur = 20;

                    ctx.beginPath();
                    // Top-left corner
                    ctx.moveTo(x + cornerLength, y);
                    ctx.lineTo(x, y);
                    ctx.lineTo(x, y + cornerLength);
                    // Top-right corner
                    ctx.moveTo(x + width - cornerLength, y);
                    ctx.lineTo(x + width, y);
                    ctx.lineTo(x + width, y + cornerLength);
                    // Bottom-left corner
                    ctx.moveTo(x, y + height - cornerLength);
                    ctx.lineTo(x, y + height);
                    ctx.lineTo(x + cornerLength, y + height);
                    // Bottom-right corner
                    ctx.moveTo(x + width, y + height - cornerLength);
                    ctx.lineTo(x + width, y + height);
                    ctx.lineTo(x + width - cornerLength, y + height);
                    ctx.stroke();
                });
            }

        } catch (err) {
            console.error("Face detection error:", err);
            setError("An error occurred during face detection.");
            stopAnalysis();
        }
    }, []);

    const startCamera = useCallback(async () => {
        setError(null);
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            });
            setStream(mediaStream);
            setIsCameraOn(true);
        } catch (err) {
             let errorMessage = 'An unknown error occurred.';
            if (err instanceof DOMException) {
                 switch (err.name) {
                    case 'NotAllowedError':
                    case 'PermissionDeniedError':
                        errorMessage = 'Camera access was denied. Please allow camera permission in your browser settings and try again.';
                        break;
                    case 'NotFoundError':
                    case 'DevicesNotFoundError':
                        errorMessage = 'No camera was found on this device.';
                        break;
                    case 'NotReadableError':
                    case 'TrackStartError':
                        errorMessage = 'The camera is currently in use by another application.';
                        break;
                    case 'OverconstrainedError':
                    case 'ConstraintNotSatisfiedError':
                         errorMessage = 'The requested camera resolution is not supported by your device.';
                         break;
                    default:
                        errorMessage = `An unexpected error occurred: ${err.message}`;
                }
            }
            setError(errorMessage);
            console.error("Error accessing camera:", err);
            setIsCameraOn(false);
        }
    }, [stream]);

    const stopCamera = useCallback(() => {
        if (isAnalyzing) {
            stopAnalysis();
        }
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
            setIsCameraOn(false);
            setAnalysisResult(null);
            if (videoRef.current) {
                videoRef.current.srcObject = null;
            }
            const overlay = overlayCanvasRef.current;
            if (overlay) {
                const ctx = overlay.getContext('2d');
                ctx?.clearRect(0, 0, overlay.width, overlay.height);
            }
        }
    }, [stream, isAnalyzing]);

    const stopAnalysis = () => {
        setIsAnalyzing(false);
        setAnalysisMode(null);
        setAnalysisResult(null);
        setIsLoadingAnalysis(false);
        if (analysisIntervalRef.current) {
            clearInterval(analysisIntervalRef.current);
            analysisIntervalRef.current = null;
        }
        if (faceDetectionIntervalRef.current) {
            clearInterval(faceDetectionIntervalRef.current);
            faceDetectionIntervalRef.current = null;
        }
        const overlay = overlayCanvasRef.current;
        if(overlay) {
             const ctx = overlay.getContext('2d');
             ctx?.clearRect(0,0, overlay.width, overlay.height);
        }
    };
    
    const toggleAnalysis = (mode: AnalysisMode) => {
        if (isAnalyzing) {
            stopAnalysis();
        } else {
            if (!isCameraOn) {
                setError("Please start the camera before starting analysis.");
                return;
            }
            setError(null);
            setIsAnalyzing(true);
            setAnalysisMode(mode);

            if (mode === 'material') {
                analyzeMaterialFrame();
                analysisIntervalRef.current = window.setInterval(analyzeMaterialFrame, 5000);
            } else if (mode === 'face') {
                if (!('FaceDetector' in window)) {
                     setError("Face detection is not supported by your browser. Analysis cannot start.");
                     stopAnalysis();
                     return;
                }
                faceDetectionIntervalRef.current = window.setInterval(detectFaces, 100);
                
                const performFaceAnalysis = async () => {
                    const video = videoRef.current;
                    const canvas = canvasRef.current;
                    if (!video || !canvas) return;
                    
                    const faceDetector = new (window as any).FaceDetector();
                    const faces = await faceDetector.detect(video);

                    if (faces.length > 0) {
                        const face = faces[0]; // Analyze the first face
                        const bb = face.boundingBox;
                        canvas.width = bb.width;
                        canvas.height = bb.height;
                        const ctx = canvas.getContext('2d');
                        if (ctx) {
                            ctx.drawImage(video, bb.x, bb.y, bb.width, bb.height, 0, 0, bb.width, bb.height);
                            const dataUrl = canvas.toDataURL('image/jpeg');
                            const base64Data = dataUrl.split(',')[1];
                            analyzeFaceFrame(base64Data);
                        }
                    } else {
                         setAnalysisResult("No face detected in the frame.");
                    }
                };
                
                performFaceAnalysis();
                analysisIntervalRef.current = window.setInterval(performFaceAnalysis, 5000);
            }
        }
    };


    useEffect(() => {
        if (isCameraOn && stream && videoRef.current) {
            videoRef.current.srcObject = stream;
        }
    }, [isCameraOn, stream]);
    
    useEffect(() => {
        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
            if (analysisIntervalRef.current) clearInterval(analysisIntervalRef.current);
            if (faceDetectionIntervalRef.current) clearInterval(faceDetectionIntervalRef.current);
        };
    }, [stream]);

    return (
        <main className="bg-gray-900 text-white min-h-screen flex flex-col items-center justify-center p-4 lg:p-8 font-sans antialiased">
            <div className="w-full max-w-7xl mx-auto flex flex-col items-center space-y-6">
                <header className="text-center">
                    <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-500 pb-2">
                        AI การมองเห็นแบบเรียลไทม์
                    </h1>
                    <p className="text-gray-400 mt-2 text-base md:text-lg">ความเป็นส่วนตัวของคุณสำคัญที่สุด ฟีดกล้องของคุณจะไม่ถูกส่งออกจากอุปกรณ์ของคุณ</p>
                </header>

                 {error && (
                    <div className="bg-red-900/40 border border-red-700 text-red-300 px-4 py-3 rounded-lg w-full max-w-3xl flex items-start space-x-3 transition-opacity duration-300">
                        <AlertTriangleIcon className="h-5 w-5 mt-0.5 flex-shrink-0" />
                        <span className="text-sm">{error}</span>
                    </div>
                )}

                <div className="w-full flex flex-col lg:flex-row gap-8 items-start">
                    <div className="w-full aspect-video bg-black rounded-xl shadow-2xl shadow-purple-500/10 overflow-hidden relative flex items-center justify-center border-2 border-gray-700 flex-1">
                        {isCameraOn && stream ? (
                            <>
                                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
                                <canvas ref={overlayCanvasRef} className="absolute top-0 left-0 w-full h-full pointer-events-none" />
                            </>
                        ) : (
                            <div className="flex flex-col items-center text-gray-600">
                               <VideoPlaceholderIcon className="w-16 h-16 mb-4" />
                               <p className="text-xl font-medium">กล้องปิดอยู่</p>
                            </div>
                        )}
                    </div>

                    <div className="w-full lg:w-96 flex-shrink-0 flex flex-col gap-6">
                         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                            <button
                                onClick={startCamera}
                                disabled={isCameraOn}
                                className="flex items-center justify-center px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold rounded-lg shadow-lg hover:from-cyan-400 hover:to-blue-400 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-opacity-75 transition-all duration-200 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed transform hover:scale-105 disabled:scale-100"
                            >
                                <CameraIcon className="mr-2 h-5 w-5" />
                                เปิดกล้อง
                            </button>
                            <button
                                onClick={stopCamera}
                                disabled={!isCameraOn}
                                className="flex items-center justify-center px-6 py-3 bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold rounded-lg shadow-lg hover:from-red-500 hover:to-pink-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-75 transition-all duration-200 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed transform hover:scale-105 disabled:scale-100"
                            >
                                <CameraOffIcon className="mr-2 h-5 w-5" />
                                ปิดกล้อง
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                             <button
                                onClick={() => toggleAnalysis('material')}
                                disabled={!isCameraOn || (isAnalyzing && analysisMode !== 'material')}
                                className={`flex items-center justify-center px-6 py-3 text-white font-semibold rounded-lg shadow-lg focus:outline-none focus:ring-2 focus:ring-opacity-75 transition-all duration-200 transform hover:scale-105 disabled:scale-100 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed ${isAnalyzing && analysisMode === 'material' ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 focus:ring-amber-500' : 'bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400 focus:ring-purple-400'}`}
                            >
                                <ScienceIcon className="mr-2 h-5 w-5" />
                                {isAnalyzing && analysisMode === 'material' ? 'หยุดการวิเคราะห์' : 'วิเคราะห์วัสดุ'}
                            </button>
                             <button
                                onClick={() => toggleAnalysis('face')}
                                disabled={!isCameraOn || (isAnalyzing && analysisMode !== 'face')}
                                className={`flex items-center justify-center px-6 py-3 text-white font-semibold rounded-lg shadow-lg focus:outline-none focus:ring-2 focus:ring-opacity-75 transition-all duration-200 transform hover:scale-105 disabled:scale-100 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed ${isAnalyzing && analysisMode === 'face' ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 focus:ring-amber-500' : 'bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 focus:ring-cyan-400'}`}
                            >
                                <UserScanIcon className="mr-2 h-5 w-5" />
                                {isAnalyzing && analysisMode === 'face' ? 'หยุดการวิเคราะห์' : 'วิเคราะห์ใบหน้า'}
                            </button>
                        </div>

                         <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 h-full min-h-[200px] flex flex-col">
                            <h2 className="text-lg font-semibold text-cyan-400 mb-3 flex-shrink-0">
                                {analysisMode === 'material' && 'การวิเคราะห์วัสดุ'}
                                {analysisMode === 'face' && 'การวิเคราะห์ใบหน้า'}
                                {!analysisMode && 'ผลการวิเคราะห์'}
                            </h2>
                            <div className="flex-1 overflow-y-auto text-gray-300 text-sm whitespace-pre-wrap font-mono">
                                {isLoadingAnalysis ? (
                                    <div className="flex items-center justify-center h-full">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400"></div>
                                        <span className="ml-3 text-gray-400">กำลังวิเคราะห์...</span>
                                    </div>
                                ) : analysisResult ? (
                                    analysisResult
                                ) : (
                                    <p className="text-gray-500">
                                        {isCameraOn ? 'เลือกโหมดการวิเคราะห์เพื่อเริ่มต้น' : 'กรุณาเปิดกล้องก่อน'}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <canvas ref={canvasRef} className="hidden" aria-hidden="true"></canvas>
        </main>
    );
};

export default App;

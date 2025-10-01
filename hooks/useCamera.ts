
import { useRef, useEffect, useCallback } from 'react';

export const useCamera = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // Create a canvas element once and keep it in the ref
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }

    const getCameraStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
        // Handle camera access denial or error
      }
    };

    getCameraStream();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const captureFrame = useCallback((): Promise<string | null> => {
    return new Promise((resolve, reject) => {
      if (!videoRef.current || !canvasRef.current) {
        return resolve(null);
      }
      
      const video = videoRef.current;
      const canvas = canvasRef.current;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');

      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        resolve(dataUrl.split(',')[1]); // Return only the base64 part
      } else {
        reject(new Error('Could not get 2D context from canvas.'));
      }
    });
  }, []);

  return { videoRef, captureFrame };
};

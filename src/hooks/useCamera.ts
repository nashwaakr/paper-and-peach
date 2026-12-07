import { useState, useEffect, useRef, useCallback } from 'react';

export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFacingUser, setIsFacingUser] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);

  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        'Browser ini belum mendukung akses kamera. Gunakan versi terbaru Chrome, Edge, atau Safari.'
      );
      return;
    }

    releaseStream();

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: isFacingUser ? 'user' : 'environment',
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });

      if (!mountedRef.current) {
        mediaStream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);
      setError(null);
    } catch (err: unknown) {
      console.error('Camera error:', err);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError') {
        setError(
          'Izin kamera ditolak. Aktifkan izin kamera pada pengaturan browser Anda lalu muat ulang.'
        );
      } else if (errName === 'NotFoundError') {
        setError('Kamera tidak ditemukan pada perangkat ini. Anda tetap bisa mengunggah foto dari galeri.');
      } else {
        setError('Kamera tidak dapat diakses saat ini. Coba lagi atau unggah foto dari galeri.');
      }
    }
  }, [isFacingUser]);

  const stopCamera = useCallback(() => {
    releaseStream();
    setStream(null);
  }, []);

  const toggleCamera = useCallback(() => {
    setIsFacingUser((prev) => !prev);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (video && stream) {
      video.srcObject = stream;
      video.play().catch(() => {});
    }
  }, [stream]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      releaseStream();
    };
  }, []);

  return {
    videoRef,
    stream,
    error,
    isFacingUser,
    startCamera,
    stopCamera,
    toggleCamera,
  };
}

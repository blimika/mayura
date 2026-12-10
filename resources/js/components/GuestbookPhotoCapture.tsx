import {
    Camera,
    CameraOff,
    CheckCircle2,
    RefreshCw,
    SwitchCamera,
    Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

type Props = {
    value: File | null;
    declined: boolean;
    onChange: (file: File | null, declined: boolean) => void;
    error?: string;
};

export function GuestbookPhotoCapture({
    value,
    declined,
    onChange,
    error,
}: Props) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [facingMode, setFacingMode] = useState<'user' | 'environment'>(
        'user',
    );
    const [cameraReady, setCameraReady] = useState(false);
    const [cameraLoading, setCameraLoading] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);

    const previewUrl = useMemo(() => {
        if (!value) {
            return null;
        }

        return URL.createObjectURL(value);
    }, [value]);

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    const stopStream = useCallback(() => {
        if (streamRef.current) {
            for (const track of streamRef.current.getTracks()) {
                track.stop();
            }
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setCameraReady(false);
    }, []);

    const startCamera = useCallback(
        async (requestedFacing: 'user' | 'environment' = facingMode) => {
            if (
                typeof navigator === 'undefined' ||
                !navigator.mediaDevices?.getUserMedia
            ) {
                setCameraError(
                    'Browser atau koneksi saat ini tidak mendukung akses kamera langsung. Anda dapat menggunakan tombol kamera HP / unggah foto di bawah.',
                );
                return;
            }

            stopStream();
            setCameraLoading(true);
            setCameraError(null);

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: { ideal: requestedFacing },
                        width: { ideal: 1280 },
                        height: { ideal: 720 },
                    },
                    audio: false,
                });

                streamRef.current = stream;

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play().catch(() => undefined);
                }

                setCameraReady(true);
            } catch {
                setCameraError(
                    'Kamera tidak dapat dibuka atau izin kamera ditolak. Anda masih dapat mengambil foto lewat kamera HP atau memilih "Tidak Bersedia Foto".',
                );
            } finally {
                setCameraLoading(false);
            }
        },
        [facingMode, stopStream],
    );

    useEffect(() => {
        if (declined || value !== null) {
            stopStream();
            return undefined;
        }

        void startCamera(facingMode);

        return () => {
            stopStream();
        };
    }, [declined, facingMode, startCamera, stopStream, value]);

    const handleCapture = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (!video || !canvas || video.videoWidth === 0) {
            return;
        }

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return;
        }

        if (facingMode === 'user') {
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    return;
                }

                const capturedFile = new File(
                    [blob],
                    `foto-tamu-${Date.now()}.jpg`,
                    { type: 'image/jpeg' },
                );
                stopStream();
                onChange(capturedFile, false);
            },
            'image/jpeg',
            0.88,
        );
    };

    const handleRetake = () => {
        setCameraError(null);
        onChange(null, false);
    };

    const handleDecline = () => {
        stopStream();
        setCameraError(null);
        onChange(null, true);
    };

    const handleEnableCameraAgain = () => {
        setCameraError(null);
        onChange(null, false);
    };

    const handleSwitchCamera = () => {
        setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'));
    };

    const handleFileFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (file) {
            stopStream();
            onChange(file, false);
        }
        e.target.value = '';
    };

    return (
        <div
            className="space-y-4 rounded-2xl border border-mayura-teal/25 bg-gradient-to-b from-teal-50/40 via-card to-card p-5 shadow-2xs sm:p-6 dark:from-teal-950/20"
            data-test="guestbook-photo-section"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <Label className="flex items-center gap-2 text-base font-semibold text-mayura-navy dark:text-white">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-mayura-teal/15 text-mayura-teal">
                            <Camera className="size-4" />
                        </span>
                        <span>Foto Pengunjung (Opsional)</span>
                    </Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Posisikan wajah pada bingkai kamera untuk dokumentasi
                        kunjungan, atau pilih &ldquo;Tidak Bersedia Foto&rdquo;
                        jika tidak berkenan.
                    </p>
                </div>

                {previewUrl && (
                    <Badge className="bg-mayura-teal text-white">
                        <CheckCircle2 className="mr-1 size-3.5" />
                        Foto Tersimpan
                    </Badge>
                )}
                {declined && (
                    <Badge variant="outline" className="text-muted-foreground">
                        <CameraOff className="mr-1 size-3.5" />
                        Tidak Menyertakan Foto
                    </Badge>
                )}
            </div>

            <canvas ref={canvasRef} className="hidden" />
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture={facingMode}
                onChange={handleFileFallback}
                className="hidden"
                data-test="guestbook-photo-file-input"
            />

            {declined ? (
                <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed bg-muted/20 p-5 text-center sm:flex-row sm:text-left">
                    <div className="flex items-center gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                            <CameraOff className="size-5" />
                        </div>
                        <div className="text-sm">
                            <div className="font-semibold">
                                Anda memilih tidak menyertakan foto.
                            </div>
                            <div className="text-xs text-muted-foreground">
                                Anda tetap dapat melanjutkan pendaftaran buku
                                tamu tanpa foto.
                            </div>
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleEnableCameraAgain}
                        className="min-h-11 shrink-0"
                        data-test="photo-undo-decline-btn"
                    >
                        <Camera className="mr-1.5 size-4" />
                        Aktifkan Kamera
                    </Button>
                </div>
            ) : previewUrl ? (
                <div className="space-y-4">
                    <div className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-mayura-teal/40 bg-slate-950 shadow-sm">
                        <img
                            src={previewUrl}
                            alt="Pratinjau foto pengunjung"
                            className="aspect-[16/10] w-full object-cover"
                            data-test="guestbook-photo-preview"
                        />
                        <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-mayura-teal/90 px-3 py-1 text-xs font-semibold text-white shadow-xs backdrop-blur-xs">
                            <CheckCircle2 className="size-3.5" />
                            <span>Pratinjau Foto</span>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleRetake}
                            className="min-h-11 px-5"
                            data-test="photo-retake-btn"
                        >
                            <RefreshCw className="mr-1.5 size-4" />
                            Ulangi Foto
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={handleDecline}
                            className="min-h-11 text-muted-foreground"
                            data-test="photo-decline-btn"
                        >
                            <CameraOff className="mr-1.5 size-4" />
                            Tidak Bersedia Foto
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-950 shadow-sm dark:border-slate-700">
                        <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            className={`aspect-[16/10] w-full object-cover ${
                                facingMode === 'user' ? '-scale-x-100' : ''
                            } ${cameraReady ? 'opacity-100' : 'opacity-30'}`}
                        />
                        {cameraReady && (
                            <>
                                <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                                    <span className="size-2 animate-pulse rounded-full bg-emerald-400" />
                                    <span>Kamera Aktif</span>
                                </div>
                                <div className="pointer-events-none absolute inset-4 rounded-xl border border-white/20" />
                            </>
                        )}
                        {!cameraReady && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center text-xs text-slate-200">
                                <div className="flex size-12 items-center justify-center rounded-full bg-white/10">
                                    <Camera className="size-6 text-mayura-teal" />
                                </div>
                                <span className="max-w-md leading-relaxed">
                                    {cameraLoading
                                        ? 'Menyiapkan kamera...'
                                        : (cameraError ??
                                          'Kamera belum aktif.')}
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {cameraReady ? (
                            <>
                                <Button
                                    type="button"
                                    onClick={handleCapture}
                                    className="min-h-11 bg-mayura-teal px-6 font-semibold text-white shadow-xs hover:bg-teal-600"
                                    data-test="photo-capture-btn"
                                >
                                    <Camera className="mr-1.5 size-4" />
                                    Ambil Foto
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleSwitchCamera}
                                    className="min-h-11"
                                    title="Ganti Kamera Depan/Belakang"
                                >
                                    <SwitchCamera className="mr-1.5 size-4" />
                                    Putar Kamera
                                </Button>
                            </>
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void startCamera(facingMode)}
                                disabled={cameraLoading}
                                className="min-h-11"
                                data-test="photo-retry-camera-btn"
                            >
                                <Camera className="mr-1.5 size-4" />
                                Buka Kamera
                            </Button>
                        )}

                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            className="min-h-11"
                            data-test="photo-upload-fallback-btn"
                        >
                            <Upload className="mr-1.5 size-4" />
                            Kamera HP / Pilih File
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            onClick={handleDecline}
                            className="min-h-11 text-muted-foreground"
                            data-test="photo-decline-btn"
                        >
                            <CameraOff className="mr-1.5 size-4" />
                            Tidak Bersedia Foto
                        </Button>
                    </div>
                </div>
            )}

            <InputError message={error} />
        </div>
    );
}

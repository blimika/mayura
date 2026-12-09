import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CameraOff, Upload } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type QrScannerModalProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onDetected: (decodedCode: string) => void;
};

type CameraOption = {
    id: string;
    label: string;
};

export function QrScannerModal({
    open,
    onOpenChange,
    onDetected,
}: QrScannerModalProps) {
    const readerElementId = useId().replace(/:/g, '');
    const scannerRef = useRef<Html5Qrcode | null>(null);
    const hasEmittedRef = useRef(false);

    const [cameras, setCameras] = useState<CameraOption[]>([]);
    const [selectedCameraId, setSelectedCameraId] = useState<string>('');
    const [isScanning, setIsScanning] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const stopScanner = useCallback(async () => {
        const scanner = scannerRef.current;
        if (!scanner) {
            setIsScanning(false);
            return;
        }

        try {
            if (scanner.isScanning) {
                await scanner.stop();
            }
            scanner.clear();
        } catch {
            // Ignore cleanup exceptions when modal closes rapidly
        } finally {
            scannerRef.current = null;
            setIsScanning(false);
        }
    }, []);

    const startScannerWithCamera = useCallback(
        async (cameraId: string) => {
            await stopScanner();
            setErrorMessage(null);
            hasEmittedRef.current = false;

            const container = document.getElementById(readerElementId);
            if (!container) {
                return;
            }

            try {
                const scanner = new Html5Qrcode(readerElementId, {
                    verbose: false,
                    formatsToSupport: [
                        Html5QrcodeSupportedFormats.QR_CODE,
                        Html5QrcodeSupportedFormats.CODE_128,
                        Html5QrcodeSupportedFormats.CODE_39,
                        Html5QrcodeSupportedFormats.EAN_13,
                    ],
                });
                scannerRef.current = scanner;

                await scanner.start(
                    cameraId,
                    {
                        fps: 10,
                        qrbox: { width: 240, height: 240 },
                    },
                    (decodedText) => {
                        if (hasEmittedRef.current) {
                            return;
                        }
                        hasEmittedRef.current = true;
                        void stopScanner().then(() => {
                            onOpenChange(false);
                            onDetected(decodedText.trim());
                        });
                    },
                    () => {
                        // Frame without QR code; ignore
                    },
                );

                setIsScanning(true);
            } catch (err) {
                const message =
                    err instanceof Error
                        ? err.message
                        : 'Tidak dapat mengakses kamera perangkat.';
                setErrorMessage(
                    `Kamera tidak tersedia atau izin ditolak (${message}). Anda tetap dapat memindai gambar QR atau memakai scanner USB.`,
                );
                setIsScanning(false);
            }
        },
        [onDetected, onOpenChange, readerElementId, stopScanner],
    );

    useEffect(() => {
        if (!open) {
            void stopScanner();
            return;
        }

        let cancelled = false;

        const initCameras = async () => {
            setErrorMessage(null);
            try {
                const available = await Html5Qrcode.getCameras();
                if (cancelled) {
                    return;
                }

                const mapped = available.map((cam, index) => ({
                    id: cam.id,
                    label: cam.label || `Kamera ${index + 1}`,
                }));
                setCameras(mapped);

                if (mapped.length > 0) {
                    const preferred =
                        mapped.find((c) =>
                            /back|rear|environment/i.test(c.label),
                        ) ?? mapped[0];
                    setSelectedCameraId(preferred.id);
                    await startScannerWithCamera(preferred.id);
                } else {
                    setErrorMessage(
                        'Tidak ditemukan perangkat kamera aktif. Gunakan unggah gambar QR atau scanner barcode USB.',
                    );
                }
            } catch {
                if (!cancelled) {
                    setErrorMessage(
                        'Akses kamera tidak tersedia di browser ini. Gunakan unggah gambar QR atau scanner barcode USB.',
                    );
                }
            }
        };

        void initCameras();

        return () => {
            cancelled = true;
            void stopScanner();
        };
    }, [open, startScannerWithCamera, stopScanner]);

    const handleFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            return;
        }

        setErrorMessage(null);
        await stopScanner();

        try {
            const fileScanner = new Html5Qrcode(readerElementId, {
                verbose: false,
            });
            const decoded = await fileScanner.scanFile(file, true);
            fileScanner.clear();
            onOpenChange(false);
            onDetected(decoded.trim());
        } catch {
            setErrorMessage(
                'QR Code / Barcode pada file gambar tidak terbaca. Pastikan gambar jelas.',
            );
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Camera className="size-5 text-primary" />
                        <span>Scan QR / Barcode Undangan</span>
                    </DialogTitle>
                    <DialogDescription>
                        Arahkan QR Code undangan tamu ke kamera atau pilih
                        gambar QR untuk verifikasi otomatis.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {cameras.length > 1 && (
                        <div className="grid gap-1.5">
                            <Label htmlFor="qr-camera-select">
                                Pilih Kamera
                            </Label>
                            <Select
                                value={selectedCameraId}
                                onValueChange={(value) => {
                                    setSelectedCameraId(value);
                                    void startScannerWithCamera(value);
                                }}
                            >
                                <SelectTrigger id="qr-camera-select">
                                    <SelectValue placeholder="Pilih kamera" />
                                </SelectTrigger>
                                <SelectContent>
                                    {cameras.map((cam) => (
                                        <SelectItem key={cam.id} value={cam.id}>
                                            {cam.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="relative overflow-hidden rounded-2xl border-2 border-mayura-gold/60 bg-slate-950 p-1 shadow-inner">
                        {/* Gold Corner Viewfinder Guides */}
                        <div className="pointer-events-none absolute top-4 left-4 z-10 size-7 rounded-tl-lg border-t-4 border-l-4 border-mayura-gold" />
                        <div className="pointer-events-none absolute top-4 right-4 z-10 size-7 rounded-tr-lg border-t-4 border-r-4 border-mayura-gold" />
                        <div className="pointer-events-none absolute bottom-4 left-4 z-10 size-7 rounded-bl-lg border-b-4 border-l-4 border-mayura-gold" />
                        <div className="pointer-events-none absolute right-4 bottom-4 z-10 size-7 rounded-br-lg border-r-4 border-b-4 border-mayura-gold" />
                        <div
                            id={readerElementId}
                            className="min-h-[260px] w-full overflow-hidden rounded-xl"
                        />
                    </div>

                    {errorMessage && (
                        <Alert variant="destructive">
                            <CameraOff className="size-4" />
                            <AlertDescription>{errorMessage}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid gap-2 border-t pt-3">
                        <Label
                            htmlFor="qr-file-upload"
                            className="flex items-center gap-1.5 text-xs"
                        >
                            <Upload className="size-3.5" />
                            <span>Atau pindai dari file gambar QR:</span>
                        </Label>
                        <Input
                            id="qr-file-upload"
                            type="file"
                            accept="image/*"
                            onChange={handleFileScan}
                        />
                    </div>
                </div>

                <DialogFooter className="gap-2">
                    {isScanning ? (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => void stopScanner()}
                        >
                            Hentikan Kamera
                        </Button>
                    ) : (
                        selectedCameraId && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    void startScannerWithCamera(
                                        selectedCameraId,
                                    )
                                }
                            >
                                Mulai Kamera
                            </Button>
                        )
                    )}
                    <Button type="button" onClick={() => onOpenChange(false)}>
                        Tutup
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

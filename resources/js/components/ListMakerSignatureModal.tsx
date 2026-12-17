import { router } from '@inertiajs/react';
import {
    CheckCircle2,
    Eraser,
    ImagePlus,
    PenTool,
    Trash2,
    Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    destroy as destroyListMakerSignature,
    store as storeListMakerSignature,
} from '@/routes/events/list-maker-signature';

type Props = {
    eventId: number;
    eventTitle: string;
    listMakerName: string | null;
    listMakerNip?: string | null;
    hasSignature: boolean;
    signatureUrl: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSaved?: () => void;
};

type InputMode = 'draw' | 'upload';

export function ListMakerSignatureModal({
    eventId,
    eventTitle,
    listMakerName,
    listMakerNip,
    hasSignature,
    signatureUrl,
    open,
    onOpenChange,
    onSaved,
}: Props) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const drawingRef = useRef(false);
    const lastPointRef = useRef<{ x: number; y: number } | null>(null);

    const [mode, setMode] = useState<InputMode>('draw');
    const [hasStroke, setHasStroke] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const initializeCanvas = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        const rect = canvas.getBoundingClientRect();
        const width = Math.max(rect.width, 320);
        const height = Math.max(rect.height, 190);

        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    };

    useEffect(() => {
        if (!open) {
            return;
        }

        setHasStroke(false);
        setSelectedFile(null);
        setFilePreviewUrl(null);
        setErrorMessage(null);
    }, [open, eventId]);

    useEffect(() => {
        if (!open || mode !== 'draw') {
            return;
        }

        const timer = window.setTimeout(() => {
            initializeCanvas();
        }, 40);

        return () => window.clearTimeout(timer);
    }, [open, mode, eventId]);

    useEffect(() => {
        return () => {
            if (filePreviewUrl) {
                URL.revokeObjectURL(filePreviewUrl);
            }
        };
    }, [filePreviewUrl]);

    const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        canvas.setPointerCapture(e.pointerId);
        const point = getCoords(e);
        drawingRef.current = true;
        lastPointRef.current = point;

        ctx.beginPath();
        ctx.arc(point.x, point.y, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();

        setHasStroke(true);
        setErrorMessage(null);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!drawingRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx || !lastPointRef.current) return;

        const nextPoint = getCoords(e);
        ctx.beginPath();
        ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
        ctx.lineTo(nextPoint.x, nextPoint.y);
        ctx.stroke();
        lastPointRef.current = nextPoint;
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (canvas && canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
        }
        drawingRef.current = false;
        lastPointRef.current = null;
    };

    const handleClearCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        const rect = canvas.getBoundingClientRect();
        ctx.clearRect(0, 0, rect.width, rect.height);
        setHasStroke(false);
        setErrorMessage(null);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (!file) {
            setSelectedFile(null);
            setFilePreviewUrl(null);
            return;
        }

        if (
            !['image/png', 'image/jpeg', 'image/webp'].includes(
                file.type.toLowerCase(),
            )
        ) {
            setErrorMessage(
                'Format file harus berupa gambar PNG, JPG, atau WEBP.',
            );
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            setErrorMessage('Ukuran file tanda tangan maksimal 2 MB.');
            return;
        }

        if (filePreviewUrl) {
            URL.revokeObjectURL(filePreviewUrl);
        }

        setSelectedFile(file);
        setFilePreviewUrl(URL.createObjectURL(file));
        setErrorMessage(null);
    };

    const handleSave = () => {
        if (mode === 'draw') {
            if (!hasStroke) {
                setErrorMessage(
                    'Mohon bubuhkan tanda tangan pembuat daftar terlebih dahulu.',
                );
                return;
            }

            const canvas = canvasRef.current;
            if (!canvas) return;

            const dataUrl = canvas.toDataURL('image/png');
            setSubmitting(true);
            setErrorMessage(null);

            router.post(
                storeListMakerSignature.url(eventId),
                { signature_data: dataUrl },
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        onSaved?.();
                        onOpenChange(false);
                    },
                    onError: (errors) => {
                        setErrorMessage(
                            errors.signature_data ??
                                'Gagal menyimpan tanda tangan. Coba ulangi.',
                        );
                    },
                    onFinish: () => setSubmitting(false),
                },
            );
            return;
        }

        if (!selectedFile) {
            setErrorMessage(
                'Mohon pilih file gambar tanda tangan terlebih dahulu.',
            );
            return;
        }

        setSubmitting(true);
        setErrorMessage(null);

        router.post(
            storeListMakerSignature.url(eventId),
            { signature_file: selectedFile },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    onSaved?.();
                    onOpenChange(false);
                },
                onError: (errors) => {
                    setErrorMessage(
                        errors.signature_file ??
                            'Gagal mengunggah tanda tangan. Coba ulangi.',
                    );
                },
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const handleDeleteSignature = () => {
        setDeleting(true);
        setErrorMessage(null);

        router.delete(destroyListMakerSignature.url(eventId), {
            preserveScroll: true,
            onSuccess: () => {
                onSaved?.();
            },
            onFinish: () => setDeleting(false),
        });
    };

    const canSave = mode === 'draw' ? hasStroke : selectedFile !== null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="max-h-[92vh] overflow-y-auto sm:max-w-lg"
                data-test="list-maker-signature-modal"
            >
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <PenTool className="size-5 text-mayura-teal" />
                        <span>Tanda Tangan Pembuat Daftar</span>
                    </DialogTitle>
                    <DialogDescription>
                        Atur tanda tangan digital untuk bagian{' '}
                        <strong>Pembuat Daftar</strong> pada hasil cetak PDF
                        Daftar Hadir. Kosongkan jika ingin ditandatangani secara
                        basah setelah dicetak.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Info Pembuat Daftar */}
                    <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <div className="text-[11px] font-medium text-muted-foreground uppercase">
                                    Pembuat Daftar
                                </div>
                                <div className="font-semibold text-mayura-navy dark:text-white">
                                    {listMakerName ??
                                        'Otomatis (Operator yang mencetak)'}
                                </div>
                                {listMakerNip && (
                                    <div className="font-mono text-xs text-muted-foreground">
                                        NIP. {listMakerNip}
                                    </div>
                                )}
                            </div>
                            <Badge
                                variant="outline"
                                className={
                                    hasSignature
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                        : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                }
                            >
                                {hasSignature
                                    ? 'TTD Sudah Diatur'
                                    : 'TTD Kosong (Opsional)'}
                            </Badge>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                            Kegiatan: {eventTitle}
                        </p>
                    </div>

                    {/* Preview TTD Tersimpan */}
                    {hasSignature && signatureUrl && (
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                                    Tanda Tangan Saat Ini (Tampil di PDF)
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={handleDeleteSignature}
                                    disabled={deleting || submitting}
                                    className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    data-test="delete-list-maker-signature-btn"
                                >
                                    <Trash2 className="mr-1 size-3.5" />
                                    {deleting
                                        ? 'Menghapus...'
                                        : 'Kosongkan TTD'}
                                </Button>
                            </div>
                            <div className="flex h-24 items-center justify-center rounded-lg border bg-white p-2">
                                <img
                                    src={signatureUrl}
                                    alt="Preview TTD Pembuat Daftar"
                                    className="max-h-20 max-w-full object-contain"
                                    data-test="list-maker-signature-preview"
                                />
                            </div>
                        </div>
                    )}

                    {/* Mode Switcher */}
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/60 p-1">
                        <button
                            type="button"
                            onClick={() => {
                                setMode('draw');
                                setErrorMessage(null);
                            }}
                            className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                                mode === 'draw'
                                    ? 'bg-background text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <PenTool className="size-3.5 text-mayura-teal" />
                            <span>Gambar Tanda Tangan</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setMode('upload');
                                setErrorMessage(null);
                            }}
                            className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                                mode === 'upload'
                                    ? 'bg-background text-foreground shadow-xs'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <Upload className="size-3.5 text-mayura-teal" />
                            <span>Unggah Gambar TTD</span>
                        </button>
                    </div>

                    {mode === 'draw' ? (
                        <div className="space-y-1.5">
                            <div className="overflow-hidden rounded-xl border-2 border-dashed border-mayura-teal/50 bg-white">
                                <canvas
                                    ref={canvasRef}
                                    onPointerDown={handlePointerDown}
                                    onPointerMove={handlePointerMove}
                                    onPointerUp={handlePointerUp}
                                    onPointerCancel={handlePointerUp}
                                    className="h-48 w-full cursor-crosshair touch-none"
                                    data-test="list-maker-signature-canvas"
                                />
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                    Gunakan mouse, touchscreen, atau stylus
                                    (latar belakang transparan).
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-xs"
                                    onClick={handleClearCanvas}
                                    disabled={submitting}
                                >
                                    <Eraser className="mr-1 size-3.5" />
                                    Ulangi
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleFileChange}
                                className="hidden"
                                data-test="list-maker-signature-file-input"
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-mayura-teal/50 bg-muted/20 p-6 text-center transition-colors hover:bg-muted/40"
                            >
                                {filePreviewUrl ? (
                                    <div className="flex flex-col items-center gap-2">
                                        <div className="flex h-24 w-56 items-center justify-center rounded-lg border bg-white p-2">
                                            <img
                                                src={filePreviewUrl}
                                                alt="Preview unggahan TTD"
                                                className="max-h-20 max-w-full object-contain"
                                            />
                                        </div>
                                        <span className="text-xs font-medium text-mayura-teal">
                                            {selectedFile?.name} (Klik untuk
                                            ganti)
                                        </span>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex size-10 items-center justify-center rounded-full bg-teal-50 text-mayura-teal dark:bg-teal-950/40 dark:text-teal-300">
                                            <ImagePlus className="size-5" />
                                        </div>
                                        <div className="text-xs font-medium text-foreground">
                                            Klik untuk memilih file gambar tanda
                                            tangan
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">
                                            Format PNG (disarankan transparan),
                                            JPG, atau WEBP · Maks. 2 MB
                                        </div>
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    {errorMessage && (
                        <p className="text-xs font-medium text-destructive">
                            {errorMessage}
                        </p>
                    )}
                </div>

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={submitting || deleting}
                    >
                        Tutup
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        disabled={submitting || deleting || !canSave}
                        className="bg-mayura-teal text-white hover:bg-teal-600"
                        data-test="save-list-maker-signature-btn"
                    >
                        <CheckCircle2 className="mr-1.5 size-4" />
                        {submitting
                            ? 'Menyimpan...'
                            : hasSignature
                              ? 'Perbarui Tanda Tangan'
                              : 'Simpan Tanda Tangan'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

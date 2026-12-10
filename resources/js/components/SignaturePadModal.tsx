import { router } from '@inertiajs/react';
import { CheckCircle2, Eraser, PenTool } from 'lucide-react';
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
import { store as storeSignature } from '@/routes/invitations/signature';

export type SignatureTargetInvitation = {
    id: number;
    invitee_name: string;
    invitee_institution?: string | null;
    invitee_position?: string | null;
    invite_code: string;
};

type Props = {
    invitation: SignatureTargetInvitation | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSaved?: () => void;
};

export function SignaturePadModal({
    invitation,
    open,
    onOpenChange,
    onSaved,
}: Props) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const drawingRef = useRef(false);
    const lastPointRef = useRef<{ x: number; y: number } | null>(null);

    const [hasStroke, setHasStroke] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        setHasStroke(false);
        setErrorMessage(null);

        const timer = window.setTimeout(() => {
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
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        }, 40);

        return () => window.clearTimeout(timer);
    }, [open, invitation?.id]);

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

    const handleClear = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        const rect = canvas.getBoundingClientRect();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, rect.width, rect.height);
        setHasStroke(false);
        setErrorMessage(null);
    };

    const handleSave = () => {
        if (!invitation) return;
        if (!hasStroke) {
            setErrorMessage('Mohon bubuhkan tanda tangan peserta terlebih dahulu.');
            return;
        }

        const canvas = canvasRef.current;
        if (!canvas) return;

        const dataUrl = canvas.toDataURL('image/png');
        setSubmitting(true);
        setErrorMessage(null);

        router.post(
            storeSignature.url(invitation.id),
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
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg" data-test="signature-pad-modal">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <PenTool className="size-5 text-mayura-teal" />
                        <span>Tanda Tangan Daftar Hadir Peserta</span>
                    </DialogTitle>
                    <DialogDescription>
                        Peserta yang telah check-in wajib membubuhkan tanda
                        tangan pada kotak di bawah ini (mendukung mouse,
                        touchscreen, atau stylus).
                    </DialogDescription>
                </DialogHeader>

                {invitation && (
                    <div className="space-y-3">
                        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-mayura-navy dark:text-white">
                                    {invitation.invitee_name}
                                </span>
                                <Badge variant="outline" className="font-mono text-xs">
                                    {invitation.invite_code}
                                </Badge>
                            </div>
                            {(invitation.invitee_position ||
                                invitation.invitee_institution) && (
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {[
                                        invitation.invitee_position,
                                        invitation.invitee_institution,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <div className="overflow-hidden rounded-xl border-2 border-dashed border-mayura-teal/50 bg-white">
                                <canvas
                                    ref={canvasRef}
                                    onPointerDown={handlePointerDown}
                                    onPointerMove={handlePointerMove}
                                    onPointerUp={handlePointerUp}
                                    onPointerCancel={handlePointerUp}
                                    className="h-52 w-full cursor-crosshair touch-none"
                                    data-test="signature-canvas"
                                />
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                    Tanda tangan otomatis tampil di Daftar Hadir
                                    PDF (SPJ).
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-xs"
                                    onClick={handleClear}
                                    disabled={submitting}
                                >
                                    <Eraser className="mr-1 size-3.5" />
                                    Ulangi
                                </Button>
                            </div>
                            {errorMessage && (
                                <p className="text-xs font-medium text-destructive">
                                    {errorMessage}
                                </p>
                            )}
                        </div>
                    </div>
                )}

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={submitting}
                    >
                        Nanti Saja
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        disabled={submitting || !hasStroke}
                        className="bg-mayura-teal text-white hover:bg-teal-600"
                        data-test="save-signature-btn"
                    >
                        <CheckCircle2 className="mr-1.5 size-4" />
                        {submitting ? 'Menyimpan...' : 'Simpan Tanda Tangan'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { VisitorProfilePayload } from '@/types';

type LookupState = 'idle' | 'loading' | 'found' | 'not_found';

type LookupResponse = {
    found: boolean;
    visitor: VisitorProfilePayload | null;
};

export function useVisitorLookup(
    buildUrl: (phone: string) => string | null,
    onFound: (visitor: VisitorProfilePayload) => void,
) {
    const [status, setStatus] = useState<LookupState>('idle');
    const lastPhoneRef = useRef<string>('');
    const abortControllerRef = useRef<AbortController | null>(null);
    const onFoundRef = useRef(onFound);
    onFoundRef.current = onFound;

    const triggerLookup = useCallback(
        async (phone: string, force = false) => {
            const digitsOnly = phone.replace(/\D/g, '');
            if (digitsOnly.length < 8) {
                setStatus('idle');
                lastPhoneRef.current = '';
                return;
            }

            if (!force && lastPhoneRef.current === digitsOnly) {
                return;
            }

            const url = buildUrl(phone);
            if (!url) {
                setStatus('idle');
                return;
            }

            abortControllerRef.current?.abort();
            const controller = new AbortController();
            abortControllerRef.current = controller;

            setStatus('loading');
            lastPhoneRef.current = digitsOnly;

            try {
                const response = await fetch(url, {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });

                if (!response.ok) {
                    setStatus('not_found');
                    return;
                }

                const payload = (await response.json()) as LookupResponse;

                if (payload.found && payload.visitor) {
                    setStatus('found');
                    onFoundRef.current(payload.visitor);
                } else {
                    setStatus('not_found');
                }
            } catch (error) {
                if (
                    error instanceof DOMException &&
                    error.name === 'AbortError'
                ) {
                    return;
                }
                setStatus('not_found');
            }
        },
        [buildUrl],
    );

    const scheduleLookup = useCallback(
        (phone: string) => {
            const digitsOnly = phone.replace(/\D/g, '');
            if (digitsOnly.length < 8) {
                setStatus('idle');
                return undefined;
            }

            const timeoutId = window.setTimeout(() => {
                void triggerLookup(phone);
            }, 350);

            return () => window.clearTimeout(timeoutId);
        },
        [triggerLookup],
    );

    const resetLookup = useCallback(() => {
        abortControllerRef.current?.abort();
        lastPhoneRef.current = '';
        setStatus('idle');
    }, []);

    useEffect(() => {
        return () => {
            abortControllerRef.current?.abort();
        };
    }, []);

    return {
        lookupStatus: status,
        triggerLookup,
        scheduleLookup,
        resetLookup,
    };
}

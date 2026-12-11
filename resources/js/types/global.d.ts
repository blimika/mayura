import type { Auth } from '@/types/auth';
import type {
    FlashMessages,
    MayuraIdentity,
    SatkerContextData,
} from '@/types/mayura';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            mayura: MayuraIdentity;
            auth: Auth;
            satkerContext: SatkerContextData;
            flash: FlashMessages;
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}

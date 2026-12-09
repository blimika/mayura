export type SatkerSummary = {
    id: number;
    code: string;
    slug: string;
    name: string;
    is_active: boolean;
};

export type UnitSummary = {
    id: number;
    satker_id?: number;
    code: string;
    name: string;
    is_pst?: boolean;
};

export type User = {
    id: number;
    satker_id: number | null;
    unit_id: number | null;
    nip: string | null;
    username: string;
    full_name: string;
    name: string;
    email: string;
    phone_wa: string;
    is_active: boolean;
    avatar?: string;
    email_verified_at: string | null;
    two_factor_enabled?: boolean;
    created_at: string;
    updated_at: string;
    roles: string[];
    permissions: string[];
    satker: SatkerSummary | null;
    unit: UnitSummary | null;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
};

export type Passkey = {
    id: number;
    name: string;
    authenticator: string | null;
    created_at_diff: string;
    last_used_at_diff: string | null;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};

import { apiClient } from './api_client';

const KEYCLOAK_URL = 'http://localhost:8100';
const REALM = 'shop-app';
const CLIENT_ID = 'shop-ui';
const REDIRECT_URI = `${window.location.origin}/callback`;

const AUTH_ENDPOINT = `${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/auth`;

export type AuthMode = 'token' | 'session';

function generateCodeVerifier(): string {
    const array = new Uint8Array(32);
    window.crypto.getRandomValues(array);
    return base64UrlEncode(array);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return base64UrlEncode(new Uint8Array(digest));
}

function base64UrlEncode(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCodePoint(bytes[i]);
    }
    return btoa(binary)
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '');
}

export const keycloakService = {
    async redirectToKeycloak(isRegister = false, useServerSession = false) {
        const verifier = generateCodeVerifier();
        const challenge = await generateCodeChallenge(verifier);
        const state = generateCodeVerifier();

        sessionStorage.setItem('pkce_code_verifier', verifier);
        sessionStorage.setItem('pkce_state', state);
        sessionStorage.setItem('pkce_auth_mode', useServerSession ? 'session' : 'token');

        const params = new URLSearchParams({
            client_id: CLIENT_ID,
            redirect_uri: REDIRECT_URI,
            response_type: 'code',
            scope: 'openid profile email',
            code_challenge: challenge,
            code_challenge_method: 'S256',
            state: state,
            prompt: 'login'
        });

        if (isRegister) {
            params.append('kc_action', 'register');
        }

        window.location.href = `${AUTH_ENDPOINT}?${params.toString()}`;
    },

    async exchangeCodeForTokens(code: string, returnedState: string | null, mode: AuthMode = 'token'): Promise<void> {
        const savedVerifier = sessionStorage.getItem('pkce_code_verifier');
        const savedState = sessionStorage.getItem('pkce_state');

        sessionStorage.removeItem('pkce_code_verifier');
        sessionStorage.removeItem('pkce_state');
        sessionStorage.removeItem('pkce_auth_mode');

        if (!savedVerifier || returnedState !== savedState) {
            throw new Error('Invalid PKCE state or missing code_verifier');
        }

        await apiClient.post('/auth/keycloak/callback', {
            code: code,
            codeVerifier: savedVerifier,
            redirectUri: REDIRECT_URI,
            mode: mode
        });
    }
};

import { apiClient } from '../services/api_client';

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { keycloakService } from '../services/keycloak_service';
import { authService } from '../services/auth_service';

export const KeycloakCallbackPage = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const [error, setError] = useState<string | null>(null);
    const isProcessing = useRef(false);

    useEffect(() => {
        if (isProcessing.current) return;
        isProcessing.current = true;

        const errorParam = searchParams.get('error');
        if (errorParam) {
            const description = searchParams.get('error_description');
            setError(description || `Keycloak authentication error: ${errorParam}`);
            return;
        }

        const code = searchParams.get('code');
        const state = searchParams.get('state');

        if (!code) {
            setError('Authorization code is missing in callback URL.');
            return;
        }

        const processKeycloakCallback = async () => {
            try {
                const authMode = (sessionStorage.getItem('kc_auth_mode') as 'session' | 'token') || 'token';
                await keycloakService.exchangeCodeForTokens(code, state, authMode);

                const response = await apiClient.get('/auth/users/roles/me');
                const roles = response.data.roleNames;
                const redirectPath = authService.getRedirectPath(roles);

                if (redirectPath) {
                    navigate(redirectPath, { replace: true });
                } else {
                    setError('No valid roles found for your account.');
                }
            } catch (err: any) {
                setError(err.message || 'Failed to complete authentication via Keycloak.');
            }
        };

        processKeycloakCallback();
    }, [searchParams, navigate]);

    if (error) {
        return (
            <div className="vh-100 w-100 d-flex align-items-center justify-content-center bg-light p-3">
                <div className="card w-100 shadow-sm border border-secondary-subtle p-4 text-center" style={{ maxWidth: '420px' }}>
                    <div className="d-inline-flex align-items-center justify-content-center bg-danger bg-opacity-10 text-danger rounded-3 p-3 mb-3 mx-auto">
                        <ShieldAlert size={32} />
                    </div>
                    <h2 className="h5 font-weight-bold text-dark mb-2">Authentication Failed</h2>
                    <div className="alert alert-danger py-2 px-3 small rounded-3 mb-4" role="alert">
                        {error}
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate('/login', { replace: true })}
                        className="btn btn-primary w-100 py-2 font-weight-bold"
                    >
                        Back to Login
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="vh-100 w-100 d-flex align-items-center justify-content-center bg-light p-3">
            <div className="card w-100 shadow-sm border border-secondary-subtle p-4 text-center" style={{ maxWidth: '420px' }}>
                <div className="d-inline-flex align-items-center justify-content-center bg-primary bg-opacity-10 text-primary rounded-3 p-3 mb-3 mx-auto">
                    <ShieldCheck size={32} />
                </div>
                <h2 className="h5 font-weight-bold text-dark mb-2">Signing you in...</h2>
                <p className="small text-muted mb-4">Verifying credentials with Keycloak</p>
                <div className="d-flex justify-content-center">
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

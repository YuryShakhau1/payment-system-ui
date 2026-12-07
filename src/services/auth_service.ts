export const authService = {
    getRedirectPath(roles: string[]): string | null {
        if (roles.includes('ROLE_ADMIN')) return '/admin';
        if (roles.includes('ROLE_USER')) return '/user';
        return null;
    }
};

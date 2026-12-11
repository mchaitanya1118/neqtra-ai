import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUserDTO } from '@neqtra/types';

interface AuthState {
  user: AuthUserDTO | null;
  accessToken: string | null;
  refreshToken: string | null;
  activeOrgId: string | null;
  activeWorkspaceId: string | null;
  setSession: (payload: {
    user: AuthUserDTO;
    accessToken: string;
    refreshToken: string;
  }) => void;
  setUser: (user: AuthUserDTO) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setActiveOrg: (orgId: string) => void;
  setActiveWorkspace: (workspaceId: string | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      activeOrgId: null,
      activeWorkspaceId: null,
      setSession: ({ user, accessToken, refreshToken }) => {
        const defaultOrg = user.organizations[0] ?? null;
        const defaultWorkspace = defaultOrg?.workspaces[0] ?? null;
        set({
          user,
          accessToken,
          refreshToken,
          activeOrgId: get().activeOrgId ?? defaultOrg?.id ?? null,
          activeWorkspaceId: get().activeWorkspaceId ?? defaultWorkspace?.id ?? null,
        });
      },
      setUser: (user) => {
        const currentOrgId = get().activeOrgId;
        const validOrg =
          user.organizations.find((o) => o.id === currentOrgId) ?? user.organizations[0] ?? null;
        const currentWsId = get().activeWorkspaceId;
        const validWs =
          validOrg?.workspaces.find((w) => w.id === currentWsId) ??
          validOrg?.workspaces[0] ??
          null;
        set({
          user,
          activeOrgId: validOrg?.id ?? null,
          activeWorkspaceId: validWs?.id ?? null,
        });
      },
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setActiveOrg: (orgId) => {
        const org = get().user?.organizations.find((o) => o.id === orgId);
        set({
          activeOrgId: orgId,
          activeWorkspaceId: org?.workspaces[0]?.id ?? null,
        });
      },
      setActiveWorkspace: (workspaceId) => set({ activeWorkspaceId: workspaceId }),
      clearSession: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          activeOrgId: null,
          activeWorkspaceId: null,
        }),
    }),
    {
      name: 'neqtra-auth-v1',
    }
  )
);

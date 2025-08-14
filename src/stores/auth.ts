import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface User {
  id: number;
  name: string;
  email: string;
}

interface AuthState {
  authToken: string | null;
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (authToken: string, user: User) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      authToken: null,
      user: null,
      isAuthenticated: false,
      setAuth: (authToken: string, user: User) =>
        set({
          authToken,
          user,
          isAuthenticated: true,
        }),
      clearAuth: () =>
        set({
          authToken: null,
          user: null,
          isAuthenticated: false,
        }),
    }),
    {
      name: "topfive-auth",
      storage: createJSONStorage(() => localStorage),
    }
  )
);

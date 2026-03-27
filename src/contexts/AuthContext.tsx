import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, getCurrentMember, getHousehold } from '../lib/supabase';
import type { Member, Household, ViewMode } from '../types/sazed';
import type { Session } from '@supabase/supabase-js';

interface AuthState {
  session: Session | null;
  member: Member | null;
  household: Household | null;
  viewMode: ViewMode;
  loading: boolean;
}

interface AuthContextType extends AuthState {
  refreshMember: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  member: null,
  household: null,
  viewMode: 'operator',
  loading: true,
  refreshMember: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    session: null,
    member: null,
    household: null,
    viewMode: 'operator',
    loading: true,
  });

  async function loadMemberData() {
    const member = await getCurrentMember();
    if (member) {
      const household = await getHousehold(member.household_id);
      setState((prev) => ({
        ...prev,
        member,
        household,
        viewMode: member.view_mode as ViewMode,
        loading: false,
      }));
    } else {
      setState((prev) => ({ ...prev, member: null, household: null, loading: false }));
    }
  }

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setState((prev) => ({ ...prev, session }));
      if (session) {
        loadMemberData();
      } else {
        setState((prev) => ({ ...prev, loading: false }));
      }
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setState((prev) => ({ ...prev, session }));
      if (session) {
        loadMemberData();
      } else {
        setState((prev) => ({
          ...prev,
          member: null,
          household: null,
          viewMode: 'operator',
          loading: false,
        }));
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, refreshMember: loadMemberData }}>
      {children}
    </AuthContext.Provider>
  );
}

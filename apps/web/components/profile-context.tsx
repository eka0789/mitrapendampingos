'use client';

import { createContext, useContext } from 'react';
import type { MyProfile } from '@/lib/api';

type ProfileState = { profile: MyProfile | null; loading: boolean };

const ProfileContext = createContext<ProfileState>({ profile: null, loading: true });

export function ProfileProvider({ profile, loading, children }: ProfileState & { children: React.ReactNode }) {
  return <ProfileContext.Provider value={{ profile, loading }}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  return useContext(ProfileContext);
}

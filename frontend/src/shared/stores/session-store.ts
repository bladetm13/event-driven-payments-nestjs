import { create } from 'zustand';
import type { User } from '@/api/generated/models';

export interface Session {
  accessToken: string;
  user: User;
}

export type SessionEndReason = 'logout' | 'refresh_failed' | 'account_blocked';

interface SessionState {
  /** `null` is a guest. The session lives in memory only, so a reload starts with a refresh. */
  session: Session | null;
  /** The last end of a session. A new object on every end, so the same reason notifies again. */
  ended: { reason: SessionEndReason } | null;
}

const useSessionStore = create<SessionState>()(() => ({ session: null, ended: null }));

export function getSession(): Session | null {
  return useSessionStore.getState().session;
}

export function setSession(session: Session): void {
  useSessionStore.setState({ session });
}

/** Ends the session and tells every end listener why, also when there was no session. */
export function endSession(reason: SessionEndReason): void {
  useSessionStore.setState({ session: null, ended: { reason } });
}

export function onSessionEnd(listener: (reason: SessionEndReason) => void): () => void {
  return useSessionStore.subscribe((state, previous) => {
    if (state.ended !== null && state.ended !== previous.ended) {
      listener(state.ended.reason);
    }
  });
}

export function useSession(): Session | null {
  return useSessionStore((state) => state.session);
}

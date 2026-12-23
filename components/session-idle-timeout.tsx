'use client';

import { useEffect } from 'react';
import { signOut, useSession } from 'next-auth/react';

const IDLE_TIMEOUT_MS = 20 * 60 * 1000;
const ACTIVITY_CHANNEL = 'upmart:session-activity';

export function SessionIdleTimeout() {
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status !== 'authenticated' || !session?.user?.id) return;

    let lastActivity = Date.now();
    let timeoutId: number | undefined;
    let lastBroadcast = 0;
    const channel = typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(ACTIVITY_CHANNEL);

    const scheduleSignOut = () => {
      window.clearTimeout(timeoutId);
      const remaining = IDLE_TIMEOUT_MS - (Date.now() - lastActivity);
      if (remaining <= 0) {
        void signOut({ callbackUrl: '/signin' });
        return;
      }
      timeoutId = window.setTimeout(scheduleSignOut, remaining);
    };

    const receiveActivity = (timestamp: number) => {
      if (!Number.isFinite(timestamp) || Date.now() - timestamp >= IDLE_TIMEOUT_MS) return;
      lastActivity = Math.max(lastActivity, timestamp);
      scheduleSignOut();
    };

    const markActivity = () => {
      const now = Date.now();
      lastActivity = now;
      scheduleSignOut();
      if (now - lastBroadcast >= 1000) {
        channel?.postMessage(now);
        lastBroadcast = now;
      }
    };

    const handleChannelMessage = (event: MessageEvent<unknown>) => {
      if (typeof event.data === 'number') receiveActivity(event.data);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') scheduleSignOut();
    };
    const activityEvents = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];

    activityEvents.forEach((eventName) => window.addEventListener(eventName, markActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);
    channel?.addEventListener('message', handleChannelMessage);
    scheduleSignOut();

    return () => {
      window.clearTimeout(timeoutId);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, markActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      channel?.removeEventListener('message', handleChannelMessage);
      channel?.close();
    };
  }, [session?.user?.id, status]);

  return null;
}

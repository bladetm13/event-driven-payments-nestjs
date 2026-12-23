import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { refreshAccessSession } from '@/api/http';
import { FullPageLoading } from '@/shared/components/FullPageLoading';
import { SessionEndHandler } from '@/shared/components/SessionEndHandler';

/**
 * Session bootstrap. The access token is in memory only, so every app load asks `refresh`
 * once. Any failure makes the visitor a guest. No route renders before the answer, because
 * the guards cannot decide without it.
 */
export function AccessController() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    // The refresh is single-flight, so the StrictMode double effect shares one request.
    void refreshAccessSession().then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <SessionEndHandler />
      {ready ? <Outlet /> : <FullPageLoading />}
    </>
  );
}

import { APP_NAME } from '@/shared/constants';

/** Sets the document title to "<page> · <app name>". React 19 moves the element to the head. */
export function PageTitle({ page }: { page: string }) {
  return <title>{`${page} · ${APP_NAME}`}</title>;
}

import { useResendConfirmationEmail } from '@/api/generated/auth/auth';
import type { ApiError } from '@/api/http';
import { MESSAGE_SOMETHING_WENT_WRONG, MESSAGE_TOO_MANY_ATTEMPTS } from './validation';

export interface ResendConfirmation {
  resend: (email: string) => void;
  isPending: boolean;
  /** The address of the last resend, set only while that resend is the latest result and it succeeded. */
  sentTo: string | undefined;
  /** The text for the error of the last resend. */
  errorMessage: string | undefined;
}

/** One resend of the confirmation email, shared by the three screens that offer it. */
export function useResendConfirmation(): ResendConfirmation {
  const mutation = useResendConfirmationEmail<ApiError>();
  const error = mutation.error;
  return {
    resend: (email) => {
      mutation.mutate({ data: { email } });
    },
    isPending: mutation.isPending,
    sentTo: mutation.isSuccess ? mutation.variables.data.email : undefined,
    errorMessage: error
      ? error.status === 429 || error.code === 'too_many_requests'
        ? MESSAGE_TOO_MANY_ATTEMPTS
        : MESSAGE_SOMETHING_WENT_WRONG
      : undefined,
  };
}

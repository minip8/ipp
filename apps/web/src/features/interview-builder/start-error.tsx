import { RetryNote } from '@/components/states';
import { ApiRequestError } from '@/lib/api';
import { startError } from './logic';

export function StartError({ error }: { error: unknown }) {
  return (
    <>
      {startError(error)}
      {error instanceof ApiRequestError && error.isRateLimited && error.retryAt && (
        <>
          {' '}
          <RetryNote error={error} can="You can start another" />
        </>
      )}
    </>
  );
}

'use client';
/** The way into the assessment games, beside the Quant track's Practice. */
import { MINIGAMES } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { Gamepad2Icon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';
import { GAMES_HREF } from '@/lib/track';

export function GamesCard() {
  const overview = useQuery({ queryKey: qk.minigames, queryFn: api.minigames });
  const played = overview.data?.games.length ?? 0;
  return (
    <Card aria-labelledby="quant-games-heading" className="space-y-3 p-4" data-testid="games-card">
      <div className="space-y-1">
        <h2 id="quant-games-heading" className="text-sm font-semibold">
          Assessment games
        </h2>
        <p className="text-sm text-fg-muted">
          Memory, attention, planning and probability games like the ones in trading firms' online
          assessments.
        </p>
      </div>
      {played > 0 && (
        <p className="text-sm text-fg-muted" data-testid="games-card-played">
          You have played <span className="font-semibold text-fg tabular">{played}</span> of{' '}
          {MINIGAMES.length}.
        </p>
      )}
      <Button asChild variant="secondary" className="w-full max-sm:h-10">
        <Link href={GAMES_HREF}>
          <Gamepad2Icon />
          Open the games
        </Link>
      </Button>
    </Card>
  );
}

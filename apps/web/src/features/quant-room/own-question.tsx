'use client';
/** A question the host writes themselves, asked straight away. HOST-ONLY until it is asked. */
import { type PoseOwnQuestionRequest, QUANT_OWN_CHARS } from '@ipp/contracts';
import { ArrowLeftIcon, SendIcon } from 'lucide-react';
import { useId } from 'react';
import { MathMarkdown } from '@/components/math-markdown';
import { Button } from '@/components/ui/button';
import { FieldHint, Label, Textarea } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useHostRoom } from './host-room';
import { SectionTitle } from './material';

export function OwnQuestion({
  value,
  onChange,
}: {
  value: PoseOwnQuestionRequest;
  onChange: (d: PoseOwnQuestionRequest | null) => void;
}) {
  const room = useHostRoom();
  const ids = { prompt: useId(), answer: useId() };
  const empty = value.prompt.trim() === '';
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      data-testid="own-question"
      onSubmit={(e) => {
        e.preventDefault();
        if (!empty) room.requestPose(value);
      }}
    >
      <div className="stable-gutter min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <Button
          size="xs"
          variant="ghost"
          className="-ml-2 max-lg:h-9"
          onClick={() => onChange(null)}
        >
          <ArrowLeftIcon /> {empty && !value.answer.trim() ? 'Back to the bank' : 'Discard it'}
        </Button>
        <div className="space-y-1.5">
          <Label htmlFor={ids.prompt}>Your question</Label>
          <Textarea
            id={ids.prompt}
            rows={5}
            autoFocus
            maxLength={QUANT_OWN_CHARS}
            value={value.prompt}
            onChange={(e) => onChange({ ...value, prompt: e.target.value })}
          />
          <FieldHint>Markdown, with mathematics between dollar signs.</FieldHint>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={ids.answer}>The answer (optional)</Label>
          <Textarea
            id={ids.answer}
            rows={3}
            maxLength={QUANT_OWN_CHARS}
            value={value.answer}
            onChange={(e) => onChange({ ...value, answer: e.target.value })}
          />
          <FieldHint>
            Only you see it, on your desk and in the report. The AI second opinion reads it too.
          </FieldHint>
        </div>
        {!empty && (
          <section data-testid="own-preview">
            <SectionTitle>What the candidate sees</SectionTitle>
            <MathMarkdown className="mt-1 text-[14px] leading-relaxed">{value.prompt}</MathMarkdown>
          </section>
        )}
      </div>
      <div className="shrink-0 border-t border-border p-3">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          className="max-lg:h-10 max-sm:w-full"
          disabled={empty || room.ended || room.busy !== null}
        >
          {room.busy === 'pose' ? <Spinner /> : <SendIcon />} Ask it now
        </Button>
      </div>
    </form>
  );
}

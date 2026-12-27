import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LandingHeader } from '@/components/landing-nav';
import { SiteFooter } from '@/components/site-footer';
import { ISSUES, SOURCE } from '@/lib/links';
import { hasSessionCookie } from '@/lib/session-cookie';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What interview++ stores, who it is shared with, and how to delete it.',
};

const LINK = 'font-medium text-accent-text underline-offset-2 hover:underline';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-9">
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-fg-muted [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={LINK}>
    {children}
  </a>
);

/** Every statement here is a promise: change what is stored or sent, and change it here too. */
export default async function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-bg">
      <LandingHeader returning={await hasSessionCookie()} />
      <main className="mx-auto max-w-2xl px-4 pt-8 pb-16 sm:px-6">
        <h1 className="text-xl font-semibold tracking-tight">Privacy</h1>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">
          interview++ stores what it needs to run your interviews and show you your progress. It has
          no advertising and no analytics, and does not sell your data. Its{' '}
          <Out href={SOURCE}>source code</Out> is public, so you can check what this page says.
        </p>

        <Section id="stored" title="What is stored">
          <ul>
            <li>
              Your name and email address, and your password as a hash. If you sign in with Google
              or GitHub, also your account id and picture there, and the access they give us to
              them.
            </li>
            <li>
              Your interviews and practice: the code and how it changed as you typed, notes, runs,
              messages, reports, quiz answers, game results, stars and private notes.
            </li>
            <li>
              While you are being interviewed or practising in a pad, how long you were away from
              the window. It appears in the report.
            </li>
            <li>
              For each sign-in, your IP address and browser. IP addresses are also counted for a
              short time to limit abuse.
            </li>
            <li>How much you use the AI features each day, and what it roughly cost you.</li>
          </ul>
          <p>If you join an interview by its link without an account, only a name is asked for.</p>
        </Section>

        <Section id="key" title="Your AI key">
          <p>
            The AI features run on an API key of your own. It is stored encrypted on our server,
            apart from the database, and used only for your requests to the provider you chose. It
            is deleted when you remove it, when you sign out, or after a day without use, and is
            never shown again apart from its last four characters.
          </p>
        </Section>

        <Section id="shared" title="Who sees it">
          <ul>
            <li>
              <span className="text-fg">People in the same room or pad</span> see your name, the
              code and the messages. The person who interviews you also sees the report, with a
              replay of the code.
            </li>
            <li>
              <span className="text-fg">The AI provider of the key in use</span> (Anthropic, OpenAI,
              Google or OpenRouter) gets the problem, the code, its results and the messages, under
              its own terms. When a person interviews you, that is their key, and it is used only if
              they ask the AI for a second opinion or a report.
            </li>
            <li>
              <span className="text-fg">Your browser’s maker</span> may turn your speech into text
              if you use voice. We get the text, never the sound.
            </li>
            <li>
              <span className="text-fg">Google Cloud</span> hosts the site, in Sydney. Your code
              runs there too, in a sandbox without internet access.
            </li>
          </ul>
        </Section>

        <Section id="editor" title="The editor extension">
          <p>
            Once you connect it, the interview++ extension sends the code and result of each run of
            a problem’s tests to your account, and can read the code of your own attempts here. Your
            conversation with its interviewer stays on your computer and with the AI service you
            chose there. You can disconnect it under{' '}
            <Link href="/settings/editors" className={LINK}>
              Editors
            </Link>
            .
          </p>
        </Section>

        <Section id="browser" title="Cookies and your browser">
          <p>
            Cookies are used only to sign you in and keep you signed in. Your settings, and work
            that is not saved yet, are kept in your browser’s own storage.
          </p>
        </Section>

        <Section id="deleting" title="Deleting it">
          <p>
            What you store is kept until you delete it. You can delete single interviews, attempts
            and runs where they are listed, or everything at once with “Delete account” in your{' '}
            <Link href="/settings/account" className={LINK}>
              account settings
            </Link>
            . That happens at once and cannot be undone. Rooms you host go with it. What you wrote
            in rooms other people host stays with them, without your name.
          </p>
        </Section>

        <Section id="contact" title="Questions">
          <p>
            Open an <Out href={ISSUES}>issue on GitHub</Out>. Issues are public, so leave out
            anything private.
          </p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}

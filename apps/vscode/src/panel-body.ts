/** What `webview/main.ts` fills in. Shared with apps/companion, which shows it in a browser. */
export const PANEL_BODY = `<main>
<div id="announce" class="unseen" role="status" aria-atomic="false"></div>
<section id="problem" aria-labelledby="title"><h1 id="title"></h1><span id="difficulty" class="difficulty"></span><div id="statement"></div><div id="about"></div></section>
<div id="split-problem" class="split" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Height of the problem" aria-controls="problem"></div>
<section id="tests" aria-labelledby="tests-title">
<h2 id="tests-title" class="unseen">Tests</h2>
<div class="bar"><button id="samples">Run samples</button><button id="submit">Submit</button><button id="own" class="quiet" aria-expanded="false" aria-controls="custom">Custom test</button><button id="stop" class="quiet" hidden>Stop</button><span id="clock" role="timer"></span><button id="finish" class="quiet" title="End the interview and get feedback" hidden>Finish</button></div>
<form id="custom" hidden><label for="custom-input">Your own test, with values in JSON</label><textarea id="custom-input" rows="3" spellcheck="false"></textarea><p id="custom-error" role="alert"></p><button id="run-custom">Run this test</button></form>
<div id="results"></div>
<p id="saved"></p>
</section>
<div id="split-tests" class="split" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Height of the tests" aria-controls="tests"></div>
<section id="chat" aria-labelledby="chat-title" hidden>
<h2 id="chat-title" class="unseen">Conversation with the interviewer</h2>
<div id="log" role="log" aria-live="off" aria-labelledby="chat-title" tabindex="0"></div>
<div id="thinking" class="line" role="status"></div>
<div id="writing" class="line" hidden>Writing your feedback. This can take a minute or two…</div>
<div id="trouble" class="line" hidden></div>
<form id="form"><textarea id="input" rows="2" aria-label="Message to the interviewer" placeholder="Talk to the interviewer"></textarea><button>Send</button></form>
<div id="next" class="line" hidden></div>
</section>
</main>`;

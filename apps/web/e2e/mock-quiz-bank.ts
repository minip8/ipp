import {
  type AnswerFeedback,
  companyHasWord,
  QuizBank,
  type QuizBankItem,
  QuizBankQuestion,
  type QuizQuestionStatus,
  type QuizResponse,
  type QuizSearchQuery,
  QuizSearchResults,
  type QuizTopic,
  SubmitStandaloneAnswerRequest,
  searchWords,
  topicInTrack,
} from '@ipp/contracts';
import {
  QUIZ_BANK_FEEDBACK,
  QUIZ_BANK_PRIOR,
  QUIZ_BANK_QUESTIONS,
  QUIZ_BANK_TOPIC,
} from './fixtures-quiz-bank';
import { QUANT_FEEDBACK, QUANT_QUESTIONS, QUANT_TOPIC } from './fixtures-quiz-quant';

type Recorded = { response: QuizResponse; feedback: AnswerFeedback; at: string };

const statusOf = (f: AnswerFeedback | undefined): QuizQuestionStatus =>
  !f
    ? 'unanswered'
    : f.needsSelfGrade
      ? 'pending'
      : f.correct
        ? 'correct'
        : f.score > 0
          ? 'partial'
          : 'incorrect';

export class MockQuizBank {
  questions = QUIZ_BANK_QUESTIONS;
  quant = QUANT_QUESTIONS;
  extra: QuizBankItem['question'][] = [];
  answers = new Map<string, Recorded>();

  constructor() {
    for (const [id, p] of Object.entries(QUIZ_BANK_PRIOR)) {
      const grade = QUIZ_BANK_FEEDBACK[id];
      if (grade)
        this.answers.set(id, { response: p.response, feedback: grade(p.response), at: p.at });
    }
  }

  private item(id: string): QuizBankItem | null {
    const question = [...this.questions, ...this.quant, ...this.extra].find((q) => q.id === id);
    if (!question) return null;
    const a = this.answers.get(id);
    return {
      question,
      status: statusOf(a?.feedback),
      score: a && !a.feedback.needsSelfGrade ? a.feedback.score : null,
      answeredAt: a?.at ?? null,
    };
  }

  search({ track, q }: QuizSearchQuery, topics: QuizTopic[]) {
    const words = searchWords(q);
    const found = [...this.questions, ...this.quant, ...this.extra].filter((question) => {
      const { subtopic, prompt, code, choices, companies } = question;
      const text = [subtopic, prompt, code?.source, ...(choices ?? []).map((c) => c.text)];
      return words.every(
        (w) =>
          text.join('\n').toLowerCase().includes(w) ||
          companies.some((c) => companyHasWord(c.company, w)),
      );
    });
    return QuizSearchResults.parse({
      topics: topics
        .filter((t) => topicInTrack(t, track))
        .map((t) => {
          const of = found.filter((question) => question.topic === t.slug);
          return { slug: t.slug, title: t.title, count: of.length, questions: of.slice(0, 5) };
        })
        .filter((t) => t.count > 0),
    });
  }

  handle(
    method: string,
    path: string,
    body: unknown,
    keyActive: boolean,
    topics: QuizTopic[],
  ): unknown {
    const notFound = (what: string) =>
      new Response(JSON.stringify({ error: { code: 'not_found', message: `${what} not found` } }), {
        status: 404,
      });
    let m = path.match(/^\/api\/quiz\/topics\/([^/]+)\/questions$/);
    if (m && method === 'GET') {
      const slug = decodeURIComponent(m[1] ?? '');
      const topic = topics.find((t) => t.slug === slug);
      if (!topic) return notFound('Topic');
      const questions = [
        ...(slug === QUIZ_BANK_TOPIC ? this.questions : slug === QUANT_TOPIC ? this.quant : []),
        ...this.extra.filter((q) => q.topic === slug),
      ];
      return QuizBank.parse({
        topic: {
          slug: topic.slug,
          title: topic.title,
          description: topic.description,
          track: topic.track,
          also: topic.also,
        },
        items: questions.map((q) => this.item(q.id)).filter((i) => i !== null),
      });
    }
    m = path.match(/^\/api\/quiz\/questions\/([^/]+)(\/answers)?$/);
    if (!m) return undefined;
    const id = decodeURIComponent(m[1] ?? '');
    const item = this.item(id);
    if (!item) return notFound('Question');
    if (!m[2] && method === 'GET') {
      const a = this.answers.get(id);
      return QuizBankQuestion.parse({
        ...item,
        response: a?.response ?? null,
        feedback: a?.feedback ?? null,
      });
    }
    if (m[2] && method === 'POST') {
      const { response } = SubmitStandaloneAnswerRequest.parse(body);
      const grade = QUIZ_BANK_FEEDBACK[id] ?? QUANT_FEEDBACK[id];
      if (!grade || response.type !== item.question.type)
        return new Response(
          JSON.stringify({ error: { code: 'bad_request', message: 'Wrong response type.' } }),
          { status: 400 },
        );
      const previous = this.answers.get(id);
      let feedback = grade(response);
      let recorded = response;
      if (response.type === 'short' && !keyActive) {
        const pending = previous?.feedback.needsSelfGrade && previous.response.type === 'short';
        if (response.selfGrade === undefined)
          feedback = {
            ...feedback,
            gradedBy: 'self',
            feedback: null,
            needsSelfGrade: true,
            score: 0,
            correct: false,
          };
        else {
          feedback = {
            ...feedback,
            gradedBy: 'self',
            feedback: null,
            needsSelfGrade: false,
            score: response.selfGrade,
            correct: response.selfGrade >= 0.7,
          };
          if (pending && previous.response.type === 'short')
            recorded = { ...response, text: previous.response.text };
        }
      }
      this.answers.set(id, { response: recorded, feedback, at: new Date().toISOString() });
      return feedback;
    }
    return undefined;
  }
}

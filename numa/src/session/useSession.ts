import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TIP_BY_ID, tipQuestion } from '../data/tips';
import { getDb } from '../db/client';
import { deleteSession, finishSession, getLevels, recordAnswer, recordTipPractice, startSession } from '../db/repo';
import { evaluateAchievements, getAnswerSamples, getPairStats, getTotalXp } from '../db/stats';
import type { Db } from '../db/types';
import { computeWeakPoints } from '../domain/weakness';
import { answerXp } from '../domain/xp';
import { EXERCISE_BY_ID, generateFocused, generateQuestion, grade, shouldAutoSubmit, type ExerciseId, type Question, type WeakPoint } from '../engine';
import { fx } from '../lib/feedback';
import { getSettings } from '../state/settings';
import type { SessionParams } from './config';
import { setLastResult } from './result';

export type Phase = 'loading' | 'show' | 'input' | 'feedback' | 'done';

export interface Feedback {
  correct: boolean;
  label: string;
  given: string;
  xp: number;
}

export interface SessionUi {
  phase: Phase;
  q: Question | null;
  qIndex: number;
  typed: string;
  answered: number;
  correct: number;
  xp: number;
  remainingMs: number;
  elapsedMs: number;
  startedAt: number;
  feedback: Feedback | null;
}

const INITIAL: SessionUi = {
  phase: 'loading',
  q: null,
  qIndex: 0,
  typed: '',
  answered: 0,
  correct: 0,
  xp: 0,
  remainingMs: 0,
  elapsedMs: 0,
  startedAt: 0,
  feedback: null,
};

const MAX_DIGITS = 9;

export function useSession(p: SessionParams) {
  const [ui, setUi] = useState<SessionUi>(() => ({ ...INITIAL, remainingMs: p.target * 1000 }));
  const R = useRef({
    db: null as Db | null,
    sessionId: 0,
    startedAt: 0,
    q: null as Question | null,
    qStart: 0,
    typed: '',
    phase: 'loading' as Phase,
    answered: 0,
    correct: 0,
    xp: 0,
    done: false,
    token: 0,
    xpBefore: 0,
    levels: {} as Record<string, number>,
    focus: [] as WeakPoint[],
    lastPrompt: '',
    chain: Promise.resolve(),
    timers: [] as ReturnType<typeof setTimeout>[],
    interval: null as ReturnType<typeof setInterval> | null,
  });

  const patch = useCallback((u: Partial<SessionUi>) => {
    if (u.phase) R.current.phase = u.phase;
    setUi((prev) => ({ ...prev, ...u }));
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    R.current.timers.push(setTimeout(fn, ms));
  }, []);

  /* ── génération ── */
  const makeQuestion = useCallback((): Question => {
    const r = R.current;
    const rng = Math.random;
    const gen = (): Question => {
      if (p.exercise === 'tips' && p.tip && TIP_BY_ID[p.tip]) return tipQuestion(TIP_BY_ID[p.tip], rng);
      if (p.exercise === 'focus') {
        if (r.focus.length === 0) return generateQuestion('eclair', 2, rng);
        const total = r.focus.reduce((s, w) => s + w.score, 0);
        let x = rng() * total;
        let chosen = r.focus[0] as WeakPoint;
        for (const w of r.focus) {
          x -= w.score;
          if (x <= 0) {
            chosen = w;
            break;
          }
        }
        const level = r.levels[chosen.target.kind === 'question' ? chosen.target.question.exercise : 'tables'] ?? 2;
        return generateFocused(chosen.target, level, rng);
      }
      const id = p.exercise as ExerciseId;
      return generateQuestion(id, r.levels[id] ?? 1, rng, id === 'eclair' ? { ops: getSettings().eclairOps } : {});
    };
    let q = gen();
    for (let i = 0; i < 6 && q.prompt === r.lastPrompt; i++) q = gen();
    r.lastPrompt = q.prompt;
    return q;
  }, [p.exercise, p.tip]);

  const showQuestion = useCallback(() => {
    const r = R.current;
    if (r.done) return;
    const q = makeQuestion();
    r.q = q;
    r.typed = '';
    const now = Date.now();
    if (q.kind === 'flash' && q.flash) {
      r.qStart = Number.MAX_SAFE_INTEGER;
      patch({ q, typed: '', feedback: null, phase: 'show', qIndex: r.answered });
      later(() => {
        if (r.done) return;
        R.current.qStart = Date.now();
        patch({ phase: 'input' });
      }, q.flash.showMs);
    } else {
      r.qStart = now;
      patch({ q, typed: '', feedback: null, phase: 'input', qIndex: r.answered });
    }
  }, [makeQuestion, patch, later]);

  /* ── fin de session ── */
  const finish = useCallback(async () => {
    const r = R.current;
    if (r.done || !r.db) return;
    r.done = true;
    r.timers.forEach(clearTimeout);
    if (r.interval) clearInterval(r.interval);
    patch({ phase: 'done' });
    const db = r.db;
    try {
      await r.chain;
      if (r.answered === 0) {
        await deleteSession(db, r.sessionId);
        router.back();
        return;
      }
      const res = await finishSession(db, r.sessionId, Date.now());
      let tipMastered = false;
      if (p.exercise === 'tips' && p.tip) tipMastered = await recordTipPractice(db, p.tip, res.correct, res.answered);
      const unlocked = await evaluateAchievements(db);
      setLastResult({ sessionId: r.sessionId, xpBefore: r.xpBefore, unlocked, levelBefore: res.levelBefore, levelAfter: res.levelAfter, tipMastered });
      fx.done();
      router.replace({ pathname: '/summary', params: { id: String(r.sessionId) } });
    } catch {
      router.back();
    }
  }, [p.exercise, p.tip, patch]);

  const advance = useCallback(() => {
    const r = R.current;
    if (r.done) return;
    if (p.mode === 'count' && r.answered >= p.target) void finish();
    else showQuestion();
  }, [finish, p.mode, p.target, showQuestion]);

  /* ── démarrage ── */
  useEffect(() => {
    const r = R.current;
    // Jeton : si l'effet est rejoué (double montage en dev), seule la dernière exécution crée la session.
    const token = ++r.token;
    Object.assign(r, { done: false, answered: 0, correct: 0, xp: 0, typed: '', q: null, lastPrompt: '', chain: Promise.resolve(), timers: [], interval: null, phase: 'loading' as Phase });
    (async () => {
      const db = await getDb();
      if (r.token !== token) return;
      r.db = db;
      r.levels = await getLevels(db);
      r.xpBefore = await getTotalXp(db);
      if (p.exercise === 'focus') {
        const [samples, pairs] = await Promise.all([getAnswerSamples(db), getPairStats(db)]);
        r.focus = computeWeakPoints(samples, pairs, Date.now()).items;
      }
      if (r.token !== token) return;
      const level = p.exercise in EXERCISE_BY_ID ? (r.levels[p.exercise] ?? 1) : 2;
      const now = Date.now();
      r.startedAt = now;
      const sessionId = await startSession(db, { exercise: p.exercise, tipId: p.tip, mode: p.mode, target: p.target, level }, now);
      if (r.token !== token) {
        await deleteSession(db, sessionId);
        return;
      }
      r.sessionId = sessionId;
      patch({ startedAt: now });
      showQuestion();
      r.interval = setInterval(() => {
        if (r.done) return;
        const elapsed = Date.now() - r.startedAt;
        if (p.mode === 'time') {
          const remaining = p.target * 1000 - elapsed;
          if (remaining <= 0) {
            void finish();
            return;
          }
          setUi((u) => (Math.ceil(remaining / 1000) === Math.ceil(u.remainingMs / 1000) ? u : { ...u, remainingMs: remaining }));
        } else {
          setUi((u) => (Math.floor(elapsed / 1000) === Math.floor(u.elapsedMs / 1000) ? u : { ...u, elapsedMs: elapsed }));
        }
      }, 100);
    })().catch(() => router.back());
    return () => {
      r.token++;
      r.done = true;
      r.timers.forEach(clearTimeout);
      if (r.interval) clearInterval(r.interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── réponse ── */
  const submit = useCallback(
    (given: string) => {
      const r = R.current;
      const q = r.q;
      if (!q || r.done || r.phase !== 'input' || !r.db) return;
      const now = Date.now();
      const timeMs = Math.max(150, now - r.qStart);
      const correct = grade(q, given);
      const xp = answerXp(correct, q.level, timeMs, q.targetMs);
      r.answered += 1;
      if (correct) r.correct += 1;
      r.xp += xp;
      const db = r.db;
      const sessionId = r.sessionId;
      r.chain = r.chain.then(() => recordAnswer(db, sessionId, q, given, correct, timeMs, xp, now)).catch(() => undefined);
      if (correct) fx.correct();
      else fx.wrong();
      patch({ phase: 'feedback', answered: r.answered, correct: r.correct, xp: r.xp, feedback: { correct, label: q.answerLabel, given, xp } });
      later(advance, correct ? 200 : q.kind === 'choice' ? 750 : 1250);
    },
    [advance, later, patch],
  );

  const setTyped = useCallback(
    (next: string) => {
      const r = R.current;
      r.typed = next;
      patch({ typed: next });
      if (r.q && shouldAutoSubmit(r.q, next)) submit(next); // validation auto dès que le nombre de chiffres attendu est atteint
    },
    [patch, submit],
  );

  const digit = useCallback(
    (d: string) => {
      const r = R.current;
      if (r.phase !== 'input' || !r.q || r.q.kind === 'choice') return;
      const t = r.typed;
      const body = t.replace('-', '');
      if (body.length >= MAX_DIGITS) return;
      if (body === '0') {
        if (d === '0') return;
        setTyped((t.startsWith('-') ? '-' : '') + d);
        return;
      }
      setTyped(t + d);
    },
    [setTyped],
  );

  const back = useCallback(() => {
    const r = R.current;
    if (r.phase !== 'input') return;
    r.typed = r.typed.slice(0, -1);
    patch({ typed: r.typed });
  }, [patch]);

  const clear = useCallback(() => {
    const r = R.current;
    if (r.phase !== 'input') return;
    r.typed = '';
    patch({ typed: '' });
  }, [patch]);

  const negate = useCallback(() => {
    const r = R.current;
    if (r.phase !== 'input' || !r.q?.allowNegative) return;
    setTyped(r.typed.startsWith('-') ? r.typed.slice(1) : `-${r.typed}`);
  }, [setTyped]);

  const submitTyped = useCallback(() => {
    const t = R.current.typed;
    if (t === '' || t === '-') return;
    submit(t);
  }, [submit]);

  const choose = useCallback((id: string) => submit(id), [submit]);
  const quit = useCallback(() => void finish(), [finish]);

  return { ui, actions: { digit, back, clear, negate, submitTyped, choose, quit } };
}

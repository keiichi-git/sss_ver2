// 【テスト専用】全バンクの同期版。本体（main.ts / src/ui / src/core など）から import 禁止。
// import するとチャンク分割（遅延読み込み）が無効になるため。
import type { BankKey, Question } from '../core/types';
import e1 from './grades/e1';
import e2 from './grades/e2';
import e3 from './grades/e3';
import e4 from './grades/e4';
import e5 from './grades/e5';
import e6 from './grades/e6';
import j1 from './grades/j1';
import j2 from './grades/j2';
import j3 from './grades/j3';
import examJunior from './exams/junior';
import examHigh from './exams/high';

export const QUESTION_BANK: Record<BankKey, Record<string, Question[]>> = {
  e1,
  e2,
  e3,
  e4,
  e5,
  e6,
  j1,
  j2,
  j3,
  'exam-junior': examJunior,
  'exam-high': examHigh,
};

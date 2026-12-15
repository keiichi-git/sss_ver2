// データ層の公開口。問題バンクは loader.ts（遅延読み込み）経由で取得する。
export { COURSES, COURSE_ORDER } from './courses';
export { loadQuestionBank } from './loader';

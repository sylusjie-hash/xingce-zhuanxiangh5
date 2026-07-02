export type PracticeMode = "practice" | "memorize";
export type YearFilter = "all" | "3" | "5" | "10";
export type NodeLevel = "root" | "section" | "type" | "topic" | "knowledge";
export type MasteryStatus = "lowVolume" | "weak" | "breakthrough" | "stable";
export type PracticeFontSize = "small" | "normal" | "large";

export interface AnnotationPoint {
  x: number;
  y: number;
}

export interface AnnotationStroke {
  id: string;
  points: AnnotationPoint[];
  color: string;
  width: number;
}

export interface KnowledgeNode {
  id: string;
  name: string;
  level: NodeLevel;
  parentId?: string;
  children: string[];
  isTested: boolean;
  targetAccuracy: number;
  frequency: number;
  scoreWeight: number;
  difficulty: number;
}

export interface Question {
  id: string;
  year: number;
  stem: string;
  options: { key: string; text: string }[];
  answer: string;
  analysis: string;
  section: string;
  type: string;
  topic: string;
  knowledge: string;
  method: string;
  model?: string;
  correctRate: number;
  wrongHotspot: string;
  estimatedSeconds: number;
}

export interface UserAbility {
  nodeId: string;
  done: number;
  correct: number;
  recentDone: number;
  recentAccuracy: number;
  mastery: number;
  status: MasteryStatus;
}

export interface PracticeSettings {
  mode: PracticeMode;
  yearFilter: YearFilter;
  difficultyRange: [number, number];
  count: number;
}

export interface AnswerRecord {
  questionId: string;
  selected?: string;
  isCorrect?: boolean;
  seconds: number;
}

export interface PracticeSession {
  id: string;
  nodeId: string;
  nodeName: string;
  settings: PracticeSettings;
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, AnswerRecord>;
  markedQuestionIds: string[];
  favoriteQuestionIds: string[];
  annotationStrokesByQuestionId: Record<string, AnnotationStroke[]>;
  fontSize: PracticeFontSize;
  nightMode: boolean;
  startedAt: string;
  submittedAt?: string;
  elapsedSeconds: number;
  questionStartedAt: number;
  lastActiveAt?: string;
}

export interface TargetExam {
  id: string;
  name: string;
  totalScore: number;
  testedNodeIds: string[];
}

export type Screen =
  | "home"
  | "hub"
  | "practice"
  | "answerCard"
  | "sessionReport"
  | "review"
  | "overallReport"
  | "history"
  | "historyReport"
  | "favorites"
  | "downloads"
  | "downloadPreview";

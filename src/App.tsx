import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bookmark,
  BookOpenCheck,
  Brush,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  ClipboardList,
  Clock3,
  Coffee,
  Download,
  Eraser,
  FileText,
  Grid2X2,
  Info,
  LineChart,
  ListChecks,
  Lock,
  Medal,
  Moon,
  MoreHorizontal,
  PenLine,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Star,
  Sun,
  Target,
  Timer,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { allPracticeNodeId, nodes, questions } from "./data/mock";
import {
  createSession,
  estimatePredictedScore,
  formatSeconds,
  getAbility,
  getDescendantIds,
  getNodePath,
  getProgress,
  getQuestionCount,
  nodeMap,
  normalizeSession,
  questionMap,
  recordAnswer,
  setQuestionAnnotations,
  submitSession,
  summarizeSession,
} from "./lib/practice";
import type {
  AnnotationPoint,
  AnnotationStroke,
  KnowledgeNode,
  PracticeFontSize,
  PracticeMode,
  PracticeSession,
  PracticeSettings,
  Screen,
  YearFilter,
} from "./types";

const storageKey = "xingce-unfinished-session";
const favoritesStorageKey = "xingce-favorite-questions";

const defaultSettings: PracticeSettings = {
  mode: "practice",
  yearFilter: "10",
  difficultyRange: [0, 100],
  count: 10,
};

const difficultyOptions: Array<{ label: string; range: [number, number]; hint: string }> = [
  { label: "不限", range: [0, 100], hint: "0%-100%" },
  { label: "基础", range: [75, 100], hint: "75%-100%" },
  { label: "常规", range: [50, 74], hint: "50%-74%" },
  { label: "攻坚", range: [0, 49], hint: "0%-49%" },
];

const questionCountOptions = [5, 10, 15, 20, 25, 30];

type HistoryTab = "practice" | "paper";
type HistoryRecordStatus = "completed" | "incomplete";
type HistoryAnswerStatus = "correct" | "wrong" | "unanswered";
type HistoryNodeStatus = "mastered" | "partial" | "weak";
type HistoryTimeFilter = "all" | "7d" | "30d" | "custom";
type HistoryStatusFilter = "all" | "completed" | "incomplete";
type DownloadTab = "paper" | "question";
type FavoriteTimeFilter = "all" | "7d" | "30d" | "custom";
type FavoriteSort = "newest" | "oldest";

interface FavoriteQuestionRecord {
  questionId: string;
  addedAt: string;
}

interface FavoriteTreeNode {
  id: string;
  label: string;
  depth: number;
  count: number;
  questionIds: string[];
  children: FavoriteTreeNode[];
}

interface HistoryRecord {
  id: string;
  title: string;
  moduleLabel: string;
  difficulty: string;
  date: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  status: HistoryRecordStatus;
  durationText: string;
  resumeNodeId?: string;
  completedAt?: string;
}

interface PaperHistoryRecord {
  id: string;
  title: string;
  difficulty: string;
  date: string;
  scoreText: string;
  status: HistoryRecordStatus;
}

interface HistoryReportNode {
  id: string;
  label: string;
  totalQuestions: number;
  correctCount: number;
  accuracyText: string;
  durationText: string;
  status: HistoryNodeStatus;
  children?: HistoryReportNode[];
}

interface HistoryReportData {
  record: HistoryRecord;
  tree: HistoryReportNode[];
  answerStatuses: HistoryAnswerStatus[];
}

interface DownloadItem {
  id: string;
  title: string;
  date: string;
  sizeText: string;
  tab: DownloadTab;
  sessionId?: string;
  note?: string;
}

const HISTORY_PRACTICE_RECORDS: HistoryRecord[] = [
  {
    id: "record-verbal-completed",
    title: "专项智能练习（言语理解与表达）",
    moduleLabel: "言语理解与表达",
    difficulty: "4.4",
    date: "2026.06.29",
    totalQuestions: 5,
    answeredCount: 5,
    correctCount: 1,
    status: "completed",
    durationText: "3分02秒",
    completedAt: "2026.06.29 11:41",
  },
  {
    id: "record-reasoning-progress",
    title: "专项智能练习（判断推理）",
    moduleLabel: "判断推理",
    difficulty: "5.0",
    date: "2026.06.29",
    totalQuestions: 15,
    answeredCount: 6,
    correctCount: 2,
    status: "incomplete",
    durationText: "2分06秒",
    resumeNodeId: "sec-logic",
  },
  {
    id: "record-politics-progress",
    title: "专项智能练习（政治理论）",
    moduleLabel: "政治理论",
    difficulty: "3.9",
    date: "2026.06.29",
    totalQuestions: 10,
    answeredCount: 0,
    correctCount: 0,
    status: "incomplete",
    durationText: "0秒",
    resumeNodeId: "sec-politics",
  },
  {
    id: "record-reading-progress",
    title: "专项智能练习（片段阅读）",
    moduleLabel: "片段阅读",
    difficulty: "4.1",
    date: "2026.06.27",
    totalQuestions: 12,
    answeredCount: 0,
    correctCount: 0,
    status: "incomplete",
    durationText: "0秒",
    resumeNodeId: "type-paragraph",
  },
];

const HISTORY_REPORT_LIBRARY: Record<string, HistoryReportData> = {
  "record-verbal-completed": {
    record: HISTORY_PRACTICE_RECORDS[0],
    tree: [
      {
        id: "verbal-root",
        label: "言语理解与表达",
        totalQuestions: 5,
        correctCount: 1,
        accuracyText: "20%",
        durationText: "3分02秒",
        status: "weak",
        children: [
          {
            id: "verbal-reading",
            label: "鐗囨闃呰",
            totalQuestions: 2,
            correctCount: 0,
            accuracyText: "0%",
            durationText: "1分08秒",
            status: "weak",
            children: [
              { id: "verbal-reading-main", label: "主旨概括", totalQuestions: 1, correctCount: 0, accuracyText: "0%", durationText: "32秒", status: "weak" },
              { id: "verbal-reading-detail", label: "细节判断", totalQuestions: 1, correctCount: 0, accuracyText: "0%", durationText: "36秒", status: "weak" },
            ],
          },
          {
            id: "verbal-logic-fill",
            label: "逻辑填空",
            totalQuestions: 2,
            correctCount: 1,
            accuracyText: "50%",
            durationText: "1分14秒",
            status: "partial",
            children: [
              { id: "verbal-logic-word", label: "实词辨析", totalQuestions: 1, correctCount: 1, accuracyText: "100%", durationText: "34秒", status: "mastered" },
              { id: "verbal-logic-idiom", label: "成语填空", totalQuestions: 1, correctCount: 0, accuracyText: "0%", durationText: "40秒", status: "weak" },
            ],
          },
          {
            id: "verbal-sentence",
            label: "语句表达",
            totalQuestions: 1,
            correctCount: 0,
            accuracyText: "0%",
            durationText: "40秒",
            status: "weak",
          },
        ],
      },
    ],
    answerStatuses: ["wrong", "wrong", "correct", "unanswered", "unanswered"],
  },
};

const PAPER_HISTORY_RECORDS: PaperHistoryRecord[] = [
  {
    id: "paper-ah-2020",
    title: "安徽省2020年面向全国重点高校定向招录选调生《行测》题（网友回忆版）",
    difficulty: "4.9",
    date: "2026.06.27",
    scoreText: "1.8/35分",
    status: "completed",
  },
  {
    id: "paper-gx-2025",
    title: "2025年广西区考公务员录用考试《行测》题（网友回忆版）",
    difficulty: "4.4",
    date: "2026.06.15",
    scoreText: "未完成",
    status: "incomplete",
  },
  {
    id: "paper-sz-2025",
    title: "2025年深圳市公务员录用考试《行测》试题",
    difficulty: "4.5",
    date: "2026.06.11",
    scoreText: "未完成",
    status: "incomplete",
  },
  {
    id: "paper-ln-2025",
    title: "2025年辽宁省公务员录用考试《行测》题（网友回忆版）",
    difficulty: "4.3",
    date: "2026.05.09",
    scoreText: "0/100分",
    status: "completed",
  },
  {
    id: "paper-ln-2026",
    title: "2026年辽宁省公务员录用考试《行测》题（网友回忆版）",
    difficulty: "4.3",
    date: "2026.05.09",
    scoreText: "0/100分",
    status: "completed",
  },
];

const DEFAULT_DOWNLOAD_ITEMS: DownloadItem[] = [
  {
    id: "download-paper-mock-2027-city",
    title: "2027年国考第十二季行测模考大赛（地市级）",
    date: "2026.04.13",
    sizeText: "1.14M",
    tab: "paper",
  },
  {
    id: "download-paper-mock-2027-admin",
    title: "2027年国考第十二季行测模考大赛（行政执法类）",
    date: "2026.04.09",
    sizeText: "1.08M",
    tab: "paper",
  },
  {
    id: "download-question-quant-session",
    title: "专项智能练习（数量关系）",
    date: "2026.07.01",
    sizeText: "0.12M",
    tab: "question",
  },
  {
    id: "download-question-politics-session",
    title: "专项智能练习（政治理论）",
    date: "2026.07.01",
    sizeText: "0.20M",
    tab: "question",
  },
  {
    id: "download-question-politics-1",
    title: "政治理论 第1题",
    date: "2026.07.01",
    sizeText: "0.08M",
    tab: "question",
    note: "单题PDF",
  },
];

const statusLabel = {
  lowVolume: "做题少",
  weak: "薄弱",
  breakthrough: "待突破",
  stable: "稳进",
};

function loadStoredSession() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    return normalizeSession(JSON.parse(raw) as PracticeSession);
  } catch {
    return null;
  }
}

function getChildren(nodeId: string) {
  return nodes.filter((node) => node.parentId === nodeId);
}

function getSectionQuestionCount(sectionName: string) {
  return questions.filter((question) => question.section === sectionName).length;
}

function getAccuracyText(nodeId: string) {
  const progress = getProgress(nodeId);
  return progress.done ? `${progress.accuracy}%` : "0%";
}

function formatDateTime(value?: string) {
  const date = value ? new Date(value) : new Date();
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

function stripHtml(html: string) {
  return html.replace(/<[^>]+>/g, "");
}

function isSameRange(left: [number, number], right: [number, number]) {
  return left[0] === right[0] && left[1] === right[1];
}

function formatNodePath(nodeId: string, separator: string) {
  const path = getNodePath(nodeId);
  const visiblePath = path.filter((node) => node.level !== "root");
  return (visiblePath.length ? visiblePath : path).map((node) => node.name).join(separator);
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getKnowledgeDiagnostics(session: PracticeSession) {
  const grouped = new Map<
    string,
    {
      nodeId?: string;
      name: string;
      total: number;
      correct: number;
      wrong: number;
      unanswered: number;
      targetAccuracy: number;
      masteryBefore: number;
    }
  >();

  session.questionIds.forEach((questionId) => {
    const question = questionMap.get(questionId);
    if (!question) return;
    const knowledgeNode = nodes.find((node) => node.level === "knowledge" && node.name === question.knowledge);
    const progress = knowledgeNode ? getProgress(knowledgeNode.id) : null;
    const current =
      grouped.get(question.knowledge) ??
      {
        nodeId: knowledgeNode?.id,
        name: question.knowledge,
        total: 0,
        correct: 0,
        wrong: 0,
        unanswered: 0,
        targetAccuracy: knowledgeNode?.targetAccuracy ?? 75,
        masteryBefore: progress?.mastery ?? 35,
      };
    const answer = session.answers[questionId];
    current.total += 1;
    if (!answer) current.unanswered += 1;
    else if (answer.isCorrect) current.correct += 1;
    else current.wrong += 1;
    grouped.set(question.knowledge, current);
  });

  return Array.from(grouped.values())
    .map((item) => {
      const accuracy = item.total ? Math.round((item.correct / item.total) * 100) : 0;
      const delta = Math.max(-8, Math.min(8, item.correct * 4 - item.wrong * 5 - item.unanswered * 3));
      const masteryAfter = clampPercent(item.masteryBefore + delta);
      const gap = accuracy - item.targetAccuracy;
      const statusKind = item.total < 3 ? "low-sample" : gap >= 0 ? "passed" : gap >= -15 ? "near" : "weak";
      const status =
        statusKind === "low-sample" ? "样本少" : statusKind === "passed" ? "已达标" : statusKind === "near" ? "接近目标" : "需复盘";
      const priority = statusKind === "weak" ? 4 : statusKind === "near" ? 3 : statusKind === "low-sample" ? 2 : 1;
      const recommendedCount = gap >= 0 ? 0 : Math.max(5, item.wrong * 3 + item.unanswered * 2);
      const reasonTags = [
        item.wrong > 0 ? "知识点未掌握" : "",
        item.unanswered > 0 ? "未完成" : "",
        item.total < 3 ? "样本不足" : "",
      ].filter(Boolean);
      const advice =
        item.unanswered > 0
          ? "先补完未答题，再看解析"
          : gap >= 0
            ? "保持手感，可进入下一个考点"
            : `先看错题解析，再补练 ${recommendedCount} 题`;
      return { ...item, accuracy, delta, masteryAfter, status, statusKind, priority, recommendedCount, reasonTags, advice };
    })
    .sort((left, right) => right.priority - left.priority || right.wrong - left.wrong || left.accuracy - right.accuracy)
    .slice(0, 4);
}

function getSessionConclusion(session: PracticeSession) {
  const summary = summarizeSession(session);
  const diagnostics = getKnowledgeDiagnostics(session);
  const targetAccuracy = diagnostics.length
    ? Math.round(
        diagnostics.reduce((sum, item) => sum + item.targetAccuracy * item.total, 0) /
          diagnostics.reduce((sum, item) => sum + item.total, 0),
      )
    : 75;
  const mainIssue = diagnostics.find((item) => item.statusKind === "weak" || item.statusKind === "near") ?? diagnostics[0];
  const gap = summary.accuracy - targetAccuracy;
  const statusKind =
    summary.total < 3 ? "low-sample" : summary.unanswered > 0 || gap < -15 ? "weak" : gap < 0 ? "near" : "passed";
  const status =
    statusKind === "low-sample" ? "样本少" : statusKind === "passed" ? "已达标" : statusKind === "near" ? "接近目标" : "需复盘";
  const headline =
    statusKind === "passed"
      ? "本次已达标，可以继续推进下一组训练。"
      : statusKind === "near"
        ? `本次接近目标，建议优先处理「${mainIssue?.name ?? session.nodeName}」。`
        : statusKind === "low-sample"
          ? "本次题量偏少，先补足样本再判断掌握情况。"
          : `本次未达标，问题集中在「${mainIssue?.name ?? session.nodeName}」。`;
  const actionText =
    statusKind === "passed"
      ? "继续下一组专项"
      : statusKind === "low-sample"
        ? "补足本考点题量"
        : "先看错题解析";
  return { summary, diagnostics, targetAccuracy, mainIssue, status, statusKind, headline, actionText };
}

function getMistakeReasons(session: PracticeSession, diagnostics: ReturnType<typeof getKnowledgeDiagnostics>) {
  const summary = summarizeSession(session);
  const totalSeconds = summary.seconds || 0;
  const averageSeconds = summary.total ? Math.round(totalSeconds / summary.total) : 0;
  const estimatedAverage = Math.round(
    session.questionIds.reduce((sum, questionId) => sum + (questionMap.get(questionId)?.estimatedSeconds ?? 45), 0) /
      Math.max(1, session.questionIds.length),
  );
  const weakDiagnostics = diagnostics.filter((item) => item.statusKind === "weak" || item.statusKind === "near");
  const wrongTotal = diagnostics.reduce((sum, item) => sum + item.wrong, 0);
  const topWrong = diagnostics.reduce((top, item) => (item.wrong > (top?.wrong ?? -1) ? item : top), diagnostics[0]);
  const reasons: Array<{ label: string; detail: string; tone: "red" | "amber" | "blue" | "green" }> = [];

  if (summary.total < 3) {
    reasons.push({ label: "样本不足", detail: "本次题量较少，结论只作为初步判断。", tone: "amber" });
  }
  if (summary.unanswered > 0) {
    reasons.push({ label: "未完成", detail: `还有 ${summary.unanswered} 道未答，优先补完或复盘未答题。`, tone: "amber" });
  }
  if (averageSeconds > estimatedAverage * 1.15 || summary.unanswered > 0) {
    reasons.push({ label: "速度不足", detail: `平均 ${averageSeconds} 秒/题，高于建议 ${estimatedAverage} 秒/题。`, tone: "blue" });
  }
  if (topWrong && wrongTotal > 0 && topWrong.wrong >= Math.max(1, Math.ceil(wrongTotal / 2))) {
    reasons.push({ label: "知识点未掌握", detail: `错题主要集中在「${topWrong.name}」。`, tone: "red" });
  }
  if (weakDiagnostics.length > 1) {
    reasons.push({ label: "知识点混淆", detail: `${weakDiagnostics.length} 个考点未达目标，建议按优先级逐个复盘。`, tone: "red" });
  }
  if (wrongTotal > 0 && weakDiagnostics.length <= 1 && summary.accuracy >= 60) {
    reasons.push({ label: "审题稳定性", detail: "整体接近目标，错题更适合逐题回看选项陷阱。", tone: "amber" });
  }
  if (!reasons.length) {
    reasons.push({ label: "表现稳定", detail: "本次没有明显短板，可继续下一组或提高难度。", tone: "green" });
  }

  return reasons.slice(0, 3);
}

export default function App() {
  const sectionNodes = useMemo(() => nodes.filter((node) => node.level === "section"), []);
  const [screen, setScreen] = useState<Screen>("home");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [settings, setSettings] = useState<PracticeSettings>(defaultSettings);
  const [session, setSession] = useState<PracticeSession | null>(() => loadStoredSession());
  const [lastSubmitted, setLastSubmitted] = useState<PracticeSession | null>(null);
  const [reviewIds, setReviewIds] = useState<string[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewReturnScreen, setReviewReturnScreen] = useState<Screen>("sessionReport");
  const [reviewReturnReport, setReviewReturnReport] = useState<PracticeSession | null>(null);
  const [answerFlash, setAnswerFlash] = useState<string | null>(null);
  const [showUnansweredConfirm, setShowUnansweredConfirm] = useState(false);
  const [showAnswerCardSheet, setShowAnswerCardSheet] = useState(false);
  const [showRestOverlay, setShowRestOverlay] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [annotationMode, setAnnotationMode] = useState(false);
  const [graphNodeId, setGraphNodeId] = useState<string | null>(null);
  const [showPracticeMenu, setShowPracticeMenu] = useState(false);
  const [practiceReturnScreen, setPracticeReturnScreen] = useState<Screen>("hub");
  const [reportBackStack, setReportBackStack] = useState<PracticeSession[]>([]);
  const [historyTab, setHistoryTab] = useState<HistoryTab>("practice");
  const [selectedHistoryReportId, setSelectedHistoryReportId] = useState<string | null>(null);
  const [expandedHistoryNodeIds, setExpandedHistoryNodeIds] = useState<string[]>([]);
  const [generatedHistoryReports, setGeneratedHistoryReports] = useState<HistoryReportData[]>([]);
  const [downloadTab, setDownloadTab] = useState<DownloadTab>("paper");
  const [downloadItems, setDownloadItems] = useState<DownloadItem[]>(DEFAULT_DOWNLOAD_ITEMS);
  const [selectedDownloadPreviewId, setSelectedDownloadPreviewId] = useState<string | null>(null);
  const [downloadPreviewReturnScreen, setDownloadPreviewReturnScreen] = useState<Screen>("downloads");
  const [favoriteQuestions, setFavoriteQuestions] = useState<FavoriteQuestionRecord[]>(() => loadFavoriteQuestions());
  const practicePaused = showRestOverlay || showAnswerCardSheet || showExitConfirm;
  const previousPracticeQuestionIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (session && !session.submittedAt) {
      localStorage.setItem(storageKey, JSON.stringify(session));
    }
  }, [session]);

  useEffect(() => {
    localStorage.setItem(favoritesStorageKey, JSON.stringify(favoriteQuestions));
  }, [favoriteQuestions]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [screen]);

  useEffect(() => {
    if (screen !== "practice" || !session || session.submittedAt || practicePaused) return undefined;
    const timer = window.setInterval(() => {
      setSession((current) => {
        if (!current || current.submittedAt) return current;
        return {
          ...current,
          elapsedSeconds: current.elapsedSeconds + 1,
          lastActiveAt: new Date().toISOString(),
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, session?.id, session?.submittedAt, practicePaused]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) : undefined;
  const currentQuestionId = session?.questionIds[session.currentIndex];
  const currentQuestion = currentQuestionId ? questionMap.get(currentQuestionId) : undefined;
  const currentAnswer = currentQuestionId && session ? session.answers[currentQuestionId] : undefined;
  const lastReport = lastSubmitted ?? (session?.submittedAt ? session : null);
  const predictedScore = estimatePredictedScore();
  const favoriteQuestionIdSet = useMemo(() => new Set(favoriteQuestions.map((item) => item.questionId)), [favoriteQuestions]);

  useEffect(() => {
    if (screen !== "practice") {
      previousPracticeQuestionIdRef.current = currentQuestionId ?? null;
      return;
    }
    if (!currentQuestionId) return;
    if (previousPracticeQuestionIdRef.current && previousPracticeQuestionIdRef.current !== currentQuestionId) {
      setShowMoreMenu(false);
    }
    previousPracticeQuestionIdRef.current = currentQuestionId;
  }, [screen, currentQuestionId]);

  function getAllHistoryReports() {
    return [...generatedHistoryReports, ...Object.values(HISTORY_REPORT_LIBRARY)];
  }

  function getAllHistoryRecords() {
    const reportRecords = getAllHistoryReports().map((item) => item.record);
    const merged = [...reportRecords, ...HISTORY_PRACTICE_RECORDS];
    return merged.filter((record, index, array) => array.findIndex((item) => item.id === record.id) === index);
  }

  function getHistoryRecordById(recordId: string) {
    return getAllHistoryRecords().find((record) => record.id === recordId) ?? null;
  }

  function getHistoryReportById(recordId: string) {
    return getAllHistoryReports().find((item) => item.record.id === recordId) ?? null;
  }

  function toggleHistoryReportNode(nodeId: string) {
    setExpandedHistoryNodeIds((current) => (current.includes(nodeId) ? current.filter((id) => id !== nodeId) : [...current, nodeId]));
  }

  function formatHistoryDuration(seconds: number) {
    const safeSeconds = Math.max(0, Math.round(seconds));
    if (safeSeconds < 60) return `${safeSeconds}秒`;
    const minutes = Math.floor(safeSeconds / 60);
    const rest = safeSeconds % 60;
    return `${minutes}分${rest}秒`;
  }

  function buildGeneratedHistoryReport(sessionToConvert: PracticeSession): HistoryReportData {
    const summary = summarizeSession(sessionToConvert);
    const grouped = new Map<string, { title: string; total: number; correct: number; seconds: number }>();

    sessionToConvert.questionIds.forEach((questionId) => {
      const question = questionMap.get(questionId);
      if (!question) return;
      const answer = sessionToConvert.answers[questionId];
      const key = question.knowledge || question.topic || question.type;
      const current =
        grouped.get(key) ?? {
          title: question.knowledge || question.topic || question.type,
          total: 0,
          correct: 0,
          seconds: 0,
        };
      current.total += 1;
      current.correct += answer?.isCorrect ? 1 : 0;
      current.seconds += answer?.seconds ?? question.estimatedSeconds ?? 40;
      grouped.set(key, current);
    });

    const children: HistoryReportNode[] = Array.from(grouped.values()).map((item, index) => ({
      id: `${sessionToConvert.id}-detail-${index + 1}`,
      label: item.title,
      totalQuestions: item.total,
      correctCount: item.correct,
      accuracyText: `${Math.round((item.correct / Math.max(1, item.total)) * 100)}%`,
      durationText: formatHistoryDuration(item.seconds),
      status: getHistoryNodeStatus(item.correct, item.total),
    }));

    const record: HistoryRecord = {
      id: `record-generated-${sessionToConvert.id}`,
      title: `专项智能练习（${sessionToConvert.nodeName}）`,
      moduleLabel: sessionToConvert.nodeName,
      difficulty: `${Math.round((sessionToConvert.settings.difficultyRange[0] + sessionToConvert.settings.difficultyRange[1]) / 20) / 5}`,
      date: formatDateTime(sessionToConvert.submittedAt).slice(0, 10).replace(/\./g, "."),
      totalQuestions: summary.total,
      answeredCount: summary.total - summary.unanswered,
      correctCount: summary.correct,
      status: "completed",
      durationText: formatHistoryDuration(summary.seconds),
      completedAt: formatDateTime(sessionToConvert.submittedAt),
    };

    return {
      record,
      tree: [
        {
          id: `${record.id}-root`,
          label: sessionToConvert.nodeName,
          totalQuestions: summary.total,
          correctCount: summary.correct,
          accuracyText: `${summary.accuracy}%`,
          durationText: formatHistoryDuration(summary.seconds),
          status: getHistoryNodeStatus(summary.correct, summary.total),
          children,
        },
      ],
      answerStatuses: sessionToConvert.questionIds.map((questionId) => {
        const answer = sessionToConvert.answers[questionId];
        if (!answer) return "unanswered";
        return answer.isCorrect ? "correct" : "wrong";
      }),
    };
  }

  function goHub() {
    setScreen("hub");
  }

  function openPracticeSettings(nodeId: string) {
    setSelectedNodeId(nodeId);
  }

  function startNodePractice(nodeId: string, returnScreen: Screen = "hub", settingsPatch?: Partial<PracticeSettings>) {
    const nextSettings = settingsPatch ? { ...settings, ...settingsPatch } : settings;
    startSession(nodeId, nextSettings, returnScreen);
  }

  function startTransferPractice(nodeId: string) {
    startNodePractice(nodeId, "sessionReport", { ...defaultSettings, count: 3, mode: "practice" });
  }

  function toggleNode(nodeId: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }

  function startSession(nodeId: string, nextSettings = settings, returnScreen: Screen = "hub") {
    const created = createSession(nodeId, nextSettings);
    if (returnScreen === "sessionReport" && lastReport) {
      setReportBackStack((current) => [...current, lastReport]);
    } else if (returnScreen !== "sessionReport") {
      setReportBackStack([]);
    }
    setSession(created);
    setPracticeReturnScreen(returnScreen);
    setLastSubmitted(null);
    setSelectedNodeId(null);
    setAnswerFlash(null);
    setShowAnswerCardSheet(false);
    setShowRestOverlay(false);
    setShowExitConfirm(false);
    setShowMoreMenu(false);
    setAnnotationMode(false);
    setScreen("practice");
  }

  function startFavoriteQuestionPractice(questionIds: string[], returnScreen: Screen = "favorites") {
    if (!questionIds.length) return;
    const firstQuestion = questionMap.get(questionIds[0]);
    if (!firstQuestion) return;
    const knowledgeNode =
      nodes.find((node) => node.level === "knowledge" && node.name === firstQuestion.knowledge) ??
      nodes.find((node) => node.level === "topic" && node.name === firstQuestion.topic) ??
      nodes.find((node) => node.level === "section" && node.name === firstQuestion.section) ??
      nodeMap.get(allPracticeNodeId);
    if (!knowledgeNode) return;

    const created = createSession(knowledgeNode.id, { ...defaultSettings, count: questionIds.length, mode: "practice" });
    const nextSession: PracticeSession = {
      ...created,
      nodeId: knowledgeNode.id,
      nodeName: knowledgeNode.name,
      questionIds,
      currentIndex: 0,
      answers: {},
      markedQuestionIds: [],
      favoriteQuestionIds: [...questionIds],
      annotationStrokesByQuestionId: {},
    };

    setReportBackStack([]);
    setSession(nextSession);
    setPracticeReturnScreen(returnScreen);
    setLastSubmitted(null);
    setSelectedNodeId(null);
    setAnswerFlash(null);
    setShowAnswerCardSheet(false);
    setShowRestOverlay(false);
    setShowExitConfirm(false);
    setShowMoreMenu(false);
    setAnnotationMode(false);
    setScreen("practice");
  }

  function resumeSession(stored: PracticeSession) {
    setSession(normalizeSession(stored));
    setPracticeReturnScreen("hub");
    setReportBackStack([]);
    setLastSubmitted(null);
    setSelectedNodeId(null);
    setShowAnswerCardSheet(false);
    setShowRestOverlay(false);
    setShowExitConfirm(false);
    setShowMoreMenu(false);
    setAnnotationMode(false);
    setScreen("practice");
  }

  function closePractice() {
    if (session && !session.submittedAt) {
      localStorage.setItem(storageKey, JSON.stringify(session));
    }
    setShowExitConfirm(false);
    setShowAnswerCardSheet(false);
    setShowRestOverlay(false);
    setShowMoreMenu(false);
    setAnnotationMode(false);
    setScreen(practiceReturnScreen);
  }

  function answerCurrent(optionKey: string) {
    if (!session || !currentQuestion) return;
    const answeredSeconds = Math.max(1, session.elapsedSeconds - (session.questionStartedAt ?? session.elapsedSeconds));
    const updated = recordAnswer(session, currentQuestion.id, optionKey, answeredSeconds);
    setSession(updated);
    setAnswerFlash(optionKey);
    if (updated.settings.mode === "practice") {
      window.setTimeout(() => {
        setAnswerFlash(null);
        if (updated.currentIndex >= updated.questionIds.length - 1) {
          setSession(updated);
          setShowAnswerCardSheet(true);
        } else {
          setSession({ ...updated, currentIndex: updated.currentIndex + 1, questionStartedAt: updated.elapsedSeconds });
        }
      }, 420);
    }
  }

  function nextQuestion() {
    if (!session) return;
    if (session.currentIndex >= session.questionIds.length - 1) {
      setShowAnswerCardSheet(true);
      return;
    }
    setAnswerFlash(null);
    setSession({ ...session, currentIndex: session.currentIndex + 1, questionStartedAt: session.elapsedSeconds });
  }

  function jumpToQuestion(index: number) {
    if (!session) return;
    setShowUnansweredConfirm(false);
    setShowAnswerCardSheet(false);
    setShowMoreMenu(false);
    setAnnotationMode(false);
    setSession({ ...session, currentIndex: index, questionStartedAt: session.elapsedSeconds });
    setScreen("practice");
  }

  function handIn(force = false) {
    if (!session) return;
    const summary = summarizeSession(session);
    if (!force && summary.unanswered > 0) {
      setShowUnansweredConfirm(true);
      return;
    }
    const submitted = submitSession(session);
    const generatedHistoryReport = buildGeneratedHistoryReport(submitted);
    setSession(submitted);
    setLastSubmitted(submitted);
    setGeneratedHistoryReports((current) => [generatedHistoryReport, ...current]);
    setSelectedHistoryReportId(generatedHistoryReport.record.id);
    localStorage.removeItem(storageKey);
    setShowUnansweredConfirm(false);
    setShowAnswerCardSheet(false);
    setShowRestOverlay(false);
    setShowExitConfirm(false);
    setShowMoreMenu(false);
    setAnnotationMode(false);
    setScreen("sessionReport");
  }

  function updateSession(patch: Partial<PracticeSession>) {
    setSession((current) => (current ? { ...current, ...patch } : current));
  }

  function toggleCurrentMarked() {
    if (!session || !currentQuestionId) return;
    const marked = new Set(session.markedQuestionIds);
    if (marked.has(currentQuestionId)) marked.delete(currentQuestionId);
    else marked.add(currentQuestionId);
    updateSession({ markedQuestionIds: [...marked] });
  }

  function toggleCurrentFavorite() {
    if (!session || !currentQuestionId) return;
    const favorites = new Set(session.favoriteQuestionIds);
    if (favorites.has(currentQuestionId)) favorites.delete(currentQuestionId);
    else favorites.add(currentQuestionId);
    updateSession({ favoriteQuestionIds: [...favorites] });
    setFavoriteQuestions((current) => {
      if (current.some((item) => item.questionId === currentQuestionId)) {
        return current.filter((item) => item.questionId !== currentQuestionId);
      }
      return [{ questionId: currentQuestionId, addedAt: new Date().toISOString() }, ...current];
    });
  }

  function updateCurrentAnnotations(questionId: string, strokes: AnnotationStroke[]) {
    setSession((current) => (current ? setQuestionAnnotations(current, questionId, strokes) : current));
  }

  function updateFontSize(fontSize: PracticeFontSize) {
    updateSession({ fontSize });
  }

  function updateNightMode(nightMode: boolean) {
    updateSession({ nightMode });
  }

  function openReview(ids: string[], startIndex = 0, returnScreen: Screen = "sessionReport") {
    if (!ids.length) return;
    setReviewIds(ids);
    setReviewIndex(startIndex);
    setReviewReturnScreen(returnScreen);
    setReviewReturnReport(returnScreen === "sessionReport" ? lastReport : null);
    setScreen("review");
  }

  function openQuestionReview(questionId: string) {
    const report = lastReport;
    if (!report) return;
    setReviewIds(report.questionIds);
    setReviewIndex(report.questionIds.indexOf(questionId));
    setReviewReturnScreen("sessionReport");
    setReviewReturnReport(report);
    setScreen("review");
  }

  function closeReview() {
    if (reviewReturnScreen === "sessionReport") {
      const returnReport = reviewReturnReport ?? lastReport ?? session;
      if (returnReport) {
        setLastSubmitted(returnReport);
      }
    }
    setReviewReturnReport(null);
    setReviewIds([]);
    setReviewIndex(0);
    setScreen(reviewReturnScreen);
  }

  function handleSessionReportBack() {
    if (practiceReturnScreen === "sessionReport" && reportBackStack.length) {
      const previousReport = reportBackStack[reportBackStack.length - 1];
      setReportBackStack((current) => current.slice(0, -1));
      setLastSubmitted(previousReport);
      setScreen("sessionReport");
      return;
    }
    setScreen(practiceReturnScreen === "sessionReport" ? "hub" : practiceReturnScreen);
  }

  function openHistoryScreen() {
    setShowPracticeMenu(false);
    setHistoryTab("practice");
    setSelectedHistoryReportId(null);
    setExpandedHistoryNodeIds([]);
    setScreen("history");
  }

  function openDownloadsScreen() {
    setShowPracticeMenu(false);
    setDownloadTab("paper");
    setScreen("downloads");
  }

  function openFavoritesScreen() {
    setShowPracticeMenu(false);
    setScreen("favorites");
  }

  function getDownloadItemBySessionId(sessionId?: string | null) {
    if (!sessionId) return null;
    return downloadItems.find((item) => item.sessionId === sessionId) ?? null;
  }

  function getDownloadItemById(itemId?: string | null) {
    if (!itemId) return null;
    return downloadItems.find((item) => item.id === itemId) ?? null;
  }

  function openDownloadPreview(itemId: string, returnScreen: Screen) {
    setSelectedDownloadPreviewId(itemId);
    setDownloadPreviewReturnScreen(returnScreen);
    setShowMoreMenu(false);
    setShowRestOverlay(false);
    setShowExitConfirm(false);
    setScreen("downloadPreview");
  }

  function registerDownloadFromSession(sessionToDownload: PracticeSession) {
    const createdItem: DownloadItem = {
      id: `download-session-${sessionToDownload.id}`,
      title: `专项智能练习（${sessionToDownload.nodeName}）`,
      date: formatDateTime().slice(0, 10),
      sizeText: `${Math.max(0.12, Math.min(0.48, sessionToDownload.questionIds.length * 0.02)).toFixed(2)}M`,
      tab: "question",
      sessionId: sessionToDownload.id,
    };

    setDownloadItems((current) => {
      if (current.some((item) => item.sessionId === sessionToDownload.id)) return current;
      return [createdItem, ...current];
    });
  }

  function registerFavoriteExport(questionIds: string[]) {
    if (!questionIds.length) return;
    const createdItem: DownloadItem = {
      id: `download-favorites-${Date.now()}`,
      title: `收藏题目导出（${questionIds.length}题）`,
      date: formatDateTime().slice(0, 10),
      sizeText: `${Math.max(0.08, Math.min(0.36, questionIds.length * 0.03)).toFixed(2)}M`,
      tab: "question",
    };
    setDownloadItems((current) => [createdItem, ...current]);
  }

  function openHistoryRecord(recordId: string) {
    const record = getHistoryRecordById(recordId);
    if (!record) return;
    if (record.status === "completed") {
      setSelectedHistoryReportId(record.id);
      setExpandedHistoryNodeIds([]);
      setScreen("historyReport");
      return;
    }
    startNodePractice(record.resumeNodeId ?? allPracticeNodeId, "history");
  }

  const content = (() => {
    switch (screen) {
      case "home":
        return <HomeScreen onEnter={goHub} />;
      case "hub":
        return (
          <HubScreen
            expanded={expanded}
            sectionNodes={sectionNodes}
            storedSession={session && !session.submittedAt ? session : loadStoredSession()}
            onBack={() => setScreen("home")}
            onOpenPracticeMenu={() => setShowPracticeMenu(true)}
            onOpenSettings={() => openPracticeSettings(allPracticeNodeId)}
            onStartNode={startNodePractice}
            onToggleNode={toggleNode}
            onResume={resumeSession}
          />
        );
      case "practice":
        return (
          <PracticeScreen
            session={session}
            question={currentQuestion}
            answer={currentAnswer}
            answerFlash={answerFlash}
            showAnswerCard={showAnswerCardSheet}
            showRest={showRestOverlay}
            showExitConfirm={showExitConfirm}
            showMoreMenu={showMoreMenu}
            annotationMode={annotationMode}
            onClose={() => setShowExitConfirm(true)}
            onSaveExit={closePractice}
            onCancelExit={() => setShowExitConfirm(false)}
            onAnswer={answerCurrent}
            onNext={nextQuestion}
            onCard={() => {
              setShowAnswerCardSheet(true);
              setShowMoreMenu(false);
            }}
            onCloseCard={() => {
              setShowAnswerCardSheet(false);
              setShowUnansweredConfirm(false);
            }}
            onRest={() => {
              setShowRestOverlay(true);
              setShowMoreMenu(false);
            }}
            onCloseRest={() => setShowRestOverlay(false)}
            onToggleMore={() => setShowMoreMenu((value) => !value)}
            onCloseMore={() => setShowMoreMenu(false)}
            onToggleMarked={toggleCurrentMarked}
            onToggleFavorite={toggleCurrentFavorite}
            onToggleAnnotation={() => {
              setAnnotationMode((value) => !value);
              setShowMoreMenu(false);
            }}
            onCloseAnnotation={() => setAnnotationMode(false)}
            onAnnotations={updateCurrentAnnotations}
            onFontSize={updateFontSize}
            onNightMode={updateNightMode}
            onJump={jumpToQuestion}
            onHandIn={() => handIn()}
            onForceHandIn={() => handIn(true)}
            onCancelHandIn={() => setShowUnansweredConfirm(false)}
            showHandInConfirm={showUnansweredConfirm}
            initialDownloaded={Boolean(getDownloadItemBySessionId(session?.id))}
            onDownloadComplete={registerDownloadFromSession}
            onOpenDownloaded={(sessionToOpen) => {
              const item = getDownloadItemBySessionId(sessionToOpen.id);
              if (!item) return;
              openDownloadPreview(item.id, "practice");
            }}
            isFavorite={Boolean(currentQuestionId && favoriteQuestionIdSet.has(currentQuestionId))}
          />
        );
      case "answerCard":
        return (
          <AnswerCardScreen
            session={session}
            showConfirm={showUnansweredConfirm}
            onBack={() => setScreen("practice")}
            onJump={jumpToQuestion}
            onHandIn={() => handIn()}
            onForceHandIn={() => handIn(true)}
            onCancelConfirm={() => setShowUnansweredConfirm(false)}
          />
        );
      case "sessionReport":
        return (
          <SessionReportScreen
            session={lastReport}
            onBack={handleSessionReportBack}
            onOpenQuestion={openQuestionReview}
            onAllReview={() => lastReport && openReview(lastReport.questionIds, 0, "sessionReport")}
            onWrongReview={() => {
              if (!lastReport) return;
              const wrongIds = lastReport.questionIds.filter((questionId) => {
                const answer = lastReport.answers[questionId];
                return !answer || !answer.isCorrect;
              });
              openReview(wrongIds.length ? wrongIds : lastReport.questionIds, 0, "sessionReport");
            }}
            onWeakPractice={(nodeId) => startNodePractice(nodeId, "sessionReport")}
            onSamplePractice={(nodeId, count) => startNodePractice(nodeId, "sessionReport", { ...defaultSettings, count, mode: "practice" })}
          />
        );
      case "history":
        return (
          <PracticeHistoryScreen
            historyTab={historyTab}
            records={getAllHistoryRecords()}
            onBack={() => setScreen("hub")}
            onTab={setHistoryTab}
            onOpenRecord={openHistoryRecord}
          />
        );
      case "historyReport":
        return (
          <HistoryReportScreen
            report={selectedHistoryReportId ? getHistoryReportById(selectedHistoryReportId) : null}
            expandedNodeIds={expandedHistoryNodeIds}
            onBack={() => setScreen("history")}
            onToggleNode={toggleHistoryReportNode}
          />
        );
      case "favorites":
        return (
          <FavoritesScreen
            favorites={favoriteQuestions}
            onBack={() => setScreen("hub")}
            onExport={registerFavoriteExport}
            onOpenQuestions={(questionIds) => startFavoriteQuestionPractice(questionIds, "favorites")}
          />
        );
      case "downloads":
        return (
          <DownloadsScreen
            tab={downloadTab}
            items={downloadItems}
            onBack={() => setScreen("hub")}
            onTab={setDownloadTab}
            onOpenItem={(itemId) => openDownloadPreview(itemId, "downloads")}
          />
        );
      case "downloadPreview":
        return (
          <DownloadPreviewScreen
            item={selectedDownloadPreviewId ? getDownloadItemById(selectedDownloadPreviewId) : null}
            onBack={() => {
              setScreen(downloadPreviewReturnScreen);
            }}
          />
        );
      case "review":
        return (
          <ReviewScreen
            session={lastReport}
            questionIds={reviewIds}
            index={reviewIndex}
            onBack={closeReview}
            onCard={closeReview}
            onPrev={() => setReviewIndex((value) => Math.max(0, value - 1))}
            onNext={() => setReviewIndex((value) => Math.min(reviewIds.length - 1, value + 1))}
            onTransferPractice={startTransferPractice}
          />
        );
      case "overallReport":
        return (
          <OverallReportScreen
            predictedScore={predictedScore}
            graphNodeId={graphNodeId}
            onBack={() => setScreen("hub")}
            onGraphNode={(nodeId) => {
              setGraphNodeId((current) => (current === nodeId ? null : nodeId));
            }}
            onPlan={(nodeId, settingsPatch) => {
              startNodePractice(nodeId, "overallReport", settingsPatch);
            }}
          />
        );
      default:
        return null;
    }
  })();

  return (
    <div className="app-shell">
      <main className="phone">{content}</main>
      {selectedNode ? (
        <SettingsSheet
          node={selectedNode}
          settings={settings}
          storedSession={session && !session.submittedAt ? session : loadStoredSession()}
          onSettings={setSettings}
          onClose={() => setSelectedNodeId(null)}
          onConfirm={() => setSelectedNodeId(null)}
          onResume={resumeSession}
        />
      ) : null}
      {showPracticeMenu ? (
        <PracticeMenuSheet
          onClose={() => setShowPracticeMenu(false)}
          onUserReport={() => {
            setShowPracticeMenu(false);
            setGraphNodeId(null);
            setScreen("overallReport");
          }}
          onHistory={openHistoryScreen}
          onDownloads={openDownloadsScreen}
          onFavorites={openFavoritesScreen}
        />
      ) : null}
    </div>
  );
}

function HomeScreen({ onEnter }: { onEnter: () => void }) {
  return (
    <section className="screen home-screen">
      <header className="home-header">
        <div>
          <p className="status-time">9:41</p>
          <button className="exam-picker" type="button">
            27年湖南省考
            <ChevronDown size={18} />
          </button>
        </div>
        <button className="icon-button notification" type="button" aria-label="通知">
          <Bell size={24} />
          <span />
        </button>
      </header>

      <div className="hero-grid">
        <button className="home-card blue" type="button" onClick={onEnter}>
          <span className="card-title">行测刷题</span>
          <span className="card-subtitle">个性化训练点拨</span>
          <span className="card-asset checklist-asset">
            <BookOpenCheck size={44} />
          </span>
          <span className="round-arrow">
            <ChevronRight size={22} />
          </span>
        </button>
        <button className="home-card coral" type="button">
          <span className="card-title">申论批改</span>
          <span className="card-subtitle">针对性批改点评</span>
          <span className="card-asset file-asset">
            <PenLine size={42} />
          </span>
          <span className="round-arrow">
            <ChevronRight size={22} />
          </span>
        </button>
      </div>

      <div className="shortcut-panel">
        {[
          ["考情分析", BarChart3],
          ["预测模考", Target],
          ["时政FM", Play],
          ["积累资料", FileText],
        ].map(([label, Icon]) => {
          const TypedIcon = Icon as typeof BarChart3;
          return (
            <button className="shortcut" type="button" key={label as string}>
              <span>
                <TypedIcon size={28} />
              </span>
              {label as string}
            </button>
          );
        })}
      </div>

      <section className="strategy-card">
        <h2>热门训练策略</h2>
        {[1, 2].map((item) => (
          <article className="course-row" key={item}>
            <div className="course-cover">
              <Medal size={24} />
            </div>
            <div>
              <h3>2026国考行测系统训练营</h3>
              <p>适用范围：考前30天冲刺 | 临时抱佛脚最多一招...</p>
              <span>47.9万人参与</span>
            </div>
          </article>
        ))}
      </section>

      <nav className="bottom-tabs">
        <button className="active" type="button">
          <Grid2X2 size={22} />资源库
        </button>
        <button type="button">
          <LineChart size={22} />备考计划
        </button>
        <button type="button">
          <CircleHelp size={22} />我的
        </button>
      </nav>
    </section>
  );
}

function HubScreen({
  expanded,
  sectionNodes,
  storedSession,
  onBack,
  onOpenPracticeMenu,
  onOpenSettings,
  onStartNode,
  onToggleNode,
  onResume,
}: {
  expanded: Set<string>;
  sectionNodes: KnowledgeNode[];
  storedSession: PracticeSession | null;
  onBack: () => void;
  onOpenPracticeMenu: () => void;
  onOpenSettings: () => void;
  onStartNode: (nodeId: string) => void;
  onToggleNode: (nodeId: string) => void;
  onResume: (session: PracticeSession) => void;
}) {
  const visibleRows = sectionNodes.flatMap((section) => flattenVisibleTree(section.id, expanded));

  return (
    <section className="screen hub-screen">
      <header className="topbar glass">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <ArrowLeft size={26} />
        </button>
        <h1>行测刷题</h1>
        <button className="icon-button practice-menu-entry" type="button" onClick={onOpenPracticeMenu} aria-label="练习菜单">
          <PracticeMenuIcon />
        </button>
      </header>

      <div className="placeholder-cards">
        <FeaturePlaceholder title="历年试卷" subtitle="历年真题，实战演练" icon={<ClipboardList size={38} />} />
        <FeaturePlaceholder title="错题训练" subtitle="错题重练，攻克弱项" icon={<RotateCcw size={38} />} />
      </div>

      <section className="practice-section">
        <div className="section-title-row">
          <h2>专项训练</h2>
          <button className="custom-practice-button" type="button" onClick={onOpenSettings}>
            <Plus size={15} />
            自定义刷题
          </button>
        </div>

        <div className="tree-list">
          {visibleRows.map(({ node, depth }) => (
            <TreeRow
              key={node.id}
              node={node}
              depth={depth}
              expanded={expanded.has(node.id)}
              storedSession={storedSession}
              onOpen={() => onStartNode(node.id)}
              onToggle={() => onToggleNode(node.id)}
              onResume={onResume}
            />
          ))}
        </div>
      </section>
    </section>
  );
}

function PracticeMenuIcon() {
  return (
    <span className="practice-menu-glyph" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function PracticeMenuSheet({
  onClose,
  onUserReport,
  onHistory,
  onDownloads,
  onFavorites,
}: {
  onClose: () => void;
  onUserReport: () => void;
  onHistory: () => void;
  onDownloads: () => void;
  onFavorites: () => void;
}) {
  return (
    <div className="sheet-backdrop practice-menu-backdrop" onClick={onClose}>
      <section className="practice-menu-sheet" onClick={(event) => event.stopPropagation()}>
        <header className="practice-menu-head">
          <h2>练习</h2>
          <button className="icon-button practice-menu-close" type="button" onClick={onClose} aria-label="关闭">
            <X size={20} />
          </button>
        </header>
        <div className="practice-menu-grid">
          <button className="practice-menu-item" type="button" onClick={onUserReport}>
            <span>
              <ClipboardList size={26} />
            </span>
            <strong>用户报告</strong>
          </button>
          <button className="practice-menu-item" type="button" onClick={onHistory}>
            <span>
              <Clock3 size={26} />
            </span>
            <strong>练习历史</strong>
          </button>
          <button className="practice-menu-item" type="button" onClick={onDownloads}>
            <span>
              <Download size={24} />
            </span>
            <strong>我的下载</strong>
          </button>
          <button className="practice-menu-item" type="button" onClick={onFavorites}>
            <span>
              <Star size={24} />
            </span>
            <strong>我的收藏</strong>
          </button>
        </div>
      </section>
    </div>
  );
}

function FavoritesScreen({
  favorites,
  onBack,
  onExport,
  onOpenQuestions,
}: {
  favorites: FavoriteQuestionRecord[];
  onBack: () => void;
  onExport: (questionIds: string[]) => void;
  onOpenQuestions: (questionIds: string[]) => void;
}) {
  const exportLimit = 5;
  const [openFilter, setOpenFilter] = useState<"time" | "sort" | null>(null);
  const [timeFilter, setTimeFilter] = useState<FavoriteTimeFilter>("all");
  const [sort, setSort] = useState<FavoriteSort>("newest");
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [showExportPrompt, setShowExportPrompt] = useState(false);
  const [exportMode, setExportMode] = useState(false);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);

  const visibleFavorites = useMemo(
    () =>
      favorites
        .filter((item) => matchesFavoriteTimeFilter(item, timeFilter))
        .sort((left, right) =>
          sort === "newest"
            ? new Date(right.addedAt).getTime() - new Date(left.addedAt).getTime()
            : new Date(left.addedAt).getTime() - new Date(right.addedAt).getTime(),
        ),
    [favorites, timeFilter, sort],
  );

  const favoriteTree = useMemo(() => buildFavoriteTree(visibleFavorites), [visibleFavorites]);
  const allVisibleQuestionIds = visibleFavorites.map((item) => item.questionId);
  const allSelected =
    allVisibleQuestionIds.length > 0 && allVisibleQuestionIds.every((questionId) => selectedQuestionIds.includes(questionId));

  function flattenFavoriteTree(nodesToRender: FavoriteTreeNode[]): FavoriteTreeNode[] {
    return nodesToRender.flatMap((node) => {
      const rows = [node];
      if (expandedIds.includes(node.id)) rows.push(...flattenFavoriteTree(node.children));
      return rows;
    });
  }

  const visibleRows = flattenFavoriteTree(favoriteTree);

  function toggleNode(nodeId: string) {
    setExpandedIds((current) => (current.includes(nodeId) ? current.filter((id) => id !== nodeId) : [...current, nodeId]));
  }

  function enterExportMode() {
    setShowExportPrompt(false);
    setExportMode(true);
    setSelectedQuestionIds([]);
  }

  function toggleNodeSelection(node: FavoriteTreeNode) {
    const allIncluded = node.questionIds.every((questionId) => selectedQuestionIds.includes(questionId));
    if (allIncluded) {
      setSelectedQuestionIds((current) => current.filter((questionId) => !node.questionIds.includes(questionId)));
      return;
    }
    setSelectedQuestionIds((current) => {
      const merged = [...current];
      node.questionIds.forEach((questionId) => {
        if (merged.includes(questionId) || merged.length >= exportLimit) return;
        merged.push(questionId);
      });
      return merged;
    });
  }

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedQuestionIds([]);
      return;
    }
    setSelectedQuestionIds(allVisibleQuestionIds.slice(0, exportLimit));
  }

  function handleConfirmExport() {
    if (!selectedQuestionIds.length) return;
    onExport(selectedQuestionIds);
    setExportMode(false);
    setSelectedQuestionIds([]);
  }

  return (
    <section className={`screen favorites-screen ${openFilter ? "filter-open" : ""}`} onClick={() => setOpenFilter(null)}>
      <div className="history-head-shell favorites-head-shell">
        <header className="topbar compact favorites-topbar" onClick={(event) => event.stopPropagation()}>
          <button className="icon-button" type="button" onClick={() => (exportMode ? setExportMode(false) : onBack())} aria-label="返回">
            <ArrowLeft size={24} />
          </button>
          <h1>收藏题目</h1>
          <button
            className="history-edit-button-react favorites-export-button"
            type="button"
            onClick={() => {
              if (exportMode) {
                setExportMode(false);
                setSelectedQuestionIds([]);
                return;
              }
              setShowExportPrompt(true);
            }}
          >
            {exportMode ? "取消" : "导出"}
          </button>
        </header>

        <div className="history-filter-row-react favorites-filter-row" onClick={(event) => event.stopPropagation()}>
          <div className="history-filter-group is-left">
            <button
              className={`history-filter-button-react ${openFilter === "time" ? "is-open" : ""}`}
              type="button"
              onClick={() => setOpenFilter((current) => (current === "time" ? null : "time"))}
            >
              <span>{getFavoriteTimeLabel(timeFilter)}</span>
              {openFilter === "time" ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {openFilter === "time" ? (
              <div className="history-filter-menu favorites-filter-menu" onClick={(event) => event.stopPropagation()}>
                {[
                  ["all", "不限"],
                  ["7d", "7天内"],
                  ["30d", "30天内"],
                  ["custom", "自定义"],
                ].map(([value, label]) => (
                  <button
                    className={timeFilter === value ? "is-active" : ""}
                    type="button"
                    key={value}
                    onClick={() => {
                      setTimeFilter(value as FavoriteTimeFilter);
                      setOpenFilter(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="history-filter-group is-right">
            <button
              className={`history-filter-button-react ${openFilter === "sort" ? "is-open" : ""}`}
              type="button"
              onClick={() => setOpenFilter((current) => (current === "sort" ? null : "sort"))}
            >
              <span>{getFavoriteSortLabel(sort)}</span>
              {openFilter === "sort" ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {openFilter === "sort" ? (
              <div className="history-filter-menu favorites-filter-menu align-right" onClick={(event) => event.stopPropagation()}>
                {[
                  ["newest", "新添加在前"],
                  ["oldest", "新添加在后"],
                ].map(([value, label]) => (
                  <button
                    className={sort === value ? "is-active" : ""}
                    type="button"
                    key={value}
                    onClick={() => {
                      setSort(value as FavoriteSort);
                      setOpenFilter(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="favorites-tree-list" onClick={(event) => event.stopPropagation()}>
        {visibleRows.length ? (
          visibleRows.map((node) => {
            const hasChildren = node.children.length > 0;
            const expanded = expandedIds.includes(node.id);
            const checked = node.questionIds.length > 0 && node.questionIds.every((questionId) => selectedQuestionIds.includes(questionId));
            return (
              <div className={`favorites-tree-row depth-${node.depth}`} key={node.id}>
                <button
                  className={`favorites-tree-toggle ${expanded ? "is-expanded" : ""}`}
                  type="button"
                  aria-label={hasChildren ? `${expanded ? "收起" : "展开"}${node.label}` : `查看${node.label}`}
                  onClick={() => {
                    if (hasChildren) {
                      toggleNode(node.id);
                      return;
                    }
                    if (!exportMode) onOpenQuestions(node.questionIds);
                  }}
                >
                  {hasChildren ? (expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />) : <ChevronRight size={16} />}
                </button>
                <button
                  className="favorites-tree-trigger"
                  type="button"
                  onClick={() => {
                    if (exportMode) return;
                    onOpenQuestions(node.questionIds);
                  }}
                >
                  <strong>{node.label}</strong>
                  <em>{node.count}道</em>
                </button>
                {exportMode ? (
                  <button
                    className={`history-select-check favorite-select-check ${checked ? "is-selected" : ""}`}
                    type="button"
                    aria-label={`选择${node.label}`}
                    onClick={() => toggleNodeSelection(node)}
                  >
                    {checked ? <Check size={14} /> : null}
                  </button>
                ) : null}
              </div>
            );
          })
        ) : (
          <div className="history-empty-card favorite-empty-card">暂无收藏题目</div>
        )}
      </div>

      {showExportPrompt ? (
        <div className="modal-backdrop favorite-export-backdrop" onClick={() => setShowExportPrompt(false)}>
          <section className="favorite-export-modal" onClick={(event) => event.stopPropagation()}>
            <p>非会员每次仅可导出 5 道题；成为会员，每次可导出 300 道题。</p>
            <div className="favorite-export-actions">
              <button type="button" onClick={() => setShowExportPrompt(false)}>
                了解会员
              </button>
              <button className="primary" type="button" onClick={enterExportMode}>
                知道了
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {exportMode ? (
        <div className="favorite-export-bar" onClick={(event) => event.stopPropagation()}>
          <div className="favorite-export-banner">
            <span>剩余可选 {Math.max(0, exportLimit - selectedQuestionIds.length)} 道，成为会员每次最多可导出 300 道题。</span>
            <button type="button">了解会员</button>
          </div>
          <div className="favorite-export-actions-bottom">
            <button className="favorite-export-select-all" type="button" onClick={toggleSelectAll}>
              <span className={`history-select-check large ${allSelected ? "is-selected" : ""}`} />
              全选
            </button>
            <button className="favorite-export-confirm" type="button" disabled={!selectedQuestionIds.length} onClick={handleConfirmExport}>
              确认导出
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function DownloadsScreen({
  tab,
  items,
  onBack,
  onTab,
  onOpenItem,
}: {
  tab: DownloadTab;
  items: DownloadItem[];
  onBack: () => void;
  onTab: (tab: DownloadTab) => void;
  onOpenItem: (itemId: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);

  const visibleItems = items.filter((item) => item.tab === tab && !deletedIds.includes(item.id));
  const allVisibleSelected = visibleItems.length > 0 && selectedIds.length === visibleItems.length;
  const usedSize = items
    .filter((item) => !deletedIds.includes(item.id))
    .reduce((sum, item) => sum + Number(item.sizeText.replace("M", "")), 0);

  function toggleEditing() {
    setIsEditing((current) => {
      if (current) setSelectedIds([]);
      return !current;
    });
  }

  function toggleSelect(id: string) {
    setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleSelectAll() {
    setSelectedIds((current) => (allVisibleSelected ? [] : visibleItems.map((item) => item.id)));
  }

  function deleteSelected() {
    if (!selectedIds.length) return;
    setDeletedIds((current) => [...current, ...selectedIds.filter((id) => !current.includes(id))]);
    setSelectedIds([]);
    setIsEditing(false);
  }

  function handleBack() {
    setIsEditing(false);
    setSelectedIds([]);
    onBack();
  }

  return (
    <section className="screen downloads-screen">
      <div className="history-head-shell download-head-shell">
        <header className="topbar compact history-topbar-react download-topbar">
          <button className="icon-button download-back-button" type="button" onClick={handleBack} aria-label="返回">
            <ArrowLeft size={24} />
          </button>
          <div className="history-tab-switch-react download-tab-switch" role="tablist" aria-label="下载类型">
            <button className={tab === "paper" ? "is-active" : ""} type="button" onClick={() => onTab("paper")}>
              试卷
            </button>
            <button className={tab === "question" ? "is-active" : ""} type="button" onClick={() => onTab("question")}>
              题目
            </button>
          </div>
          <button className="history-edit-button-react" type="button" onClick={toggleEditing}>
            {isEditing ? "取消" : "编辑"}
          </button>
        </header>
      </div>

      <div className="download-library-list">
        {visibleItems.length ? (
          visibleItems.map((item) => (
            <div className={`history-record-row ${isEditing ? "is-editing" : ""}`} key={item.id}>
              {isEditing ? (
                <button
                  className={`history-select-check ${selectedIds.includes(item.id) ? "is-selected" : ""}`}
                  type="button"
                  onClick={() => toggleSelect(item.id)}
                  aria-label={`选择${item.title}`}
                >
                  {selectedIds.includes(item.id) ? <Check size={14} /> : null}
                </button>
              ) : null}
              <button className="download-record-card" type="button" onClick={() => (isEditing ? toggleSelect(item.id) : onOpenItem(item.id))}>
                <span className="download-file-icon" aria-hidden="true">
                  <b>PDF</b>
                </span>
                <span className="download-record-copy">
                  <strong>{item.title}</strong>
                  <small>{item.date}</small>
                </span>
                <em>{item.sizeText}</em>
              </button>
            </div>
          ))
        ) : (
          <div className="history-empty-card download-empty-card">暂无已下载资料</div>
        )}
      </div>

      <p className="download-storage-meta">已占用空间 {usedSize.toFixed(2)}M / 剩余空间 80449M</p>

      {isEditing ? (
        <div className="history-edit-action-bar">
          <button
            className={`history-select-check large ${allVisibleSelected ? "is-selected" : ""}`}
            type="button"
            onClick={toggleSelectAll}
            aria-label="全选"
          >
            {allVisibleSelected ? <Check size={15} /> : null}
          </button>
          <button className="history-edit-action-button" type="button" onClick={toggleSelectAll}>
            全选
          </button>
          <button className="history-edit-delete-button" type="button" onClick={deleteSelected} disabled={!selectedIds.length}>
            删除
          </button>
        </div>
      ) : null}
    </section>
  );
}

function DownloadPreviewScreen({
  item,
  onBack,
}: {
  item: DownloadItem | null;
  onBack: () => void;
}) {
  if (!item) {
    return (
      <section className="screen center-screen">
        <p>暂无可查看的已下载资料</p>
        <button className="primary-action" type="button" onClick={onBack}>
          返回
        </button>
      </section>
    );
  }

  return (
    <section className="screen download-preview-screen">
      <header className="topbar compact download-preview-topbar">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <ArrowLeft size={24} />
        </button>
        <h1>{item.title}</h1>
        <button className="icon-button" type="button" aria-label="分享">
          <Share2 size={20} />
        </button>
      </header>

      <div className="download-preview-stack">
        {[1, 2, 3].map((page) => (
          <article className="download-preview-page" key={`${item.id}-${page}`}>
            <div className="download-preview-page-head">
              <strong>{page}/3</strong>
              <span>{item.title}</span>
              <b>粉笔</b>
            </div>
            {page === 1 ? (
              <div className="download-preview-cover">
                <h2>{item.title}</h2>
                <div className="download-preview-banner">
                  <i />
                  <span>扫描二维码 下载上岸仓APP</span>
                </div>
                <small>第 1 页，共 3 页</small>
              </div>
            ) : (
              <div className="download-preview-body">
                <p>1. 以可迁移方法为核心，对本次专项题型做整卷留存与离线查看。</p>
                <p>2. 当前原型仅演示已下载 PDF 预览样式与返回路径，不涉及真实文件解析。</p>
                <p>3. 从做题页进入时，返回将直接回到原来的做题页面。</p>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function PracticeHistoryScreen({
  historyTab,
  records,
  onBack,
  onTab,
  onOpenRecord,
}: {
  historyTab: HistoryTab;
  records: HistoryRecord[];
  onBack: () => void;
  onTab: (tab: HistoryTab) => void;
  onOpenRecord: (recordId: string) => void;
}) {
  const [openFilter, setOpenFilter] = useState<"status" | "time" | null>(null);
  const [timeFilter, setTimeFilter] = useState<HistoryTimeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<HistoryStatusFilter>("all");
  const [isEditing, setIsEditing] = useState(false);
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [deletedRecordIds, setDeletedRecordIds] = useState<string[]>([]);

  function parseHistoryDate(dateText: string) {
    const normalized = dateText.replace(/\./g, "-");
    return new Date(`${normalized}T00:00:00`);
  }

  function getTimeFilterLabel(value: HistoryTimeFilter) {
    if (value === "7d") return "7天内";
    if (value === "30d") return "30天内";
    if (value === "custom") return "自定义";
    return "全部时间";
  }

  function getStatusFilterLabel(value: HistoryStatusFilter) {
    if (value === "completed") return "已完成";
    if (value === "incomplete") return "未完成";
    return "全部状态";
  }

  const today = new Date("2026-07-01T00:00:00");
  function matchesFilter<T extends { date: string; status: HistoryRecordStatus }>(record: T) {
    if (deletedRecordIds.includes((record as { id?: string }).id ?? "")) return false;
    if (statusFilter !== "all" && record.status !== statusFilter) return false;
    if (timeFilter === "all" || timeFilter === "custom") return true;
    const diffDays = Math.floor((today.getTime() - parseHistoryDate(record.date).getTime()) / (1000 * 60 * 60 * 24));
    if (timeFilter === "7d") return diffDays <= 7;
    return diffDays <= 30;
  }

  const visibleRecords = historyTab === "practice" ? records.filter(matchesFilter) : [];
  const visiblePaperRecords = historyTab === "paper" ? PAPER_HISTORY_RECORDS.filter(matchesFilter) : [];
  const currentVisibleIds = (historyTab === "practice" ? visibleRecords : visiblePaperRecords).map((record) => record.id);

  function toggleEditing() {
    setIsEditing((current) => {
      if (current) {
        setSelectedRecordIds([]);
      }
      return !current;
    });
    setOpenFilter(null);
  }

  function toggleSelectRecord(recordId: string) {
    setSelectedRecordIds((current) => (current.includes(recordId) ? current.filter((id) => id !== recordId) : [...current, recordId]));
  }

  function toggleSelectAllRecords() {
    setSelectedRecordIds((current) => (currentVisibleIds.length > 0 && current.length === currentVisibleIds.length ? [] : currentVisibleIds));
  }

  function deleteSelectedRecords() {
    if (!selectedRecordIds.length) return;
    setDeletedRecordIds((current) => [...current, ...selectedRecordIds.filter((id) => !current.includes(id))]);
    setSelectedRecordIds([]);
    setIsEditing(false);
  }

  return (
    <section className={`screen history-screen ${openFilter ? "filter-open" : ""}`} onClick={() => setOpenFilter(null)}>
      <div className="history-head-shell">
        <header className="topbar compact history-topbar-react">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <ArrowLeft size={24} />
        </button>
        <div className="history-tab-switch-react" role="tablist" aria-label="历史类型">
          <button className={historyTab === "practice" ? "is-active" : ""} type="button" onClick={() => onTab("practice")}>
            练习
          </button>
          <button className={historyTab === "paper" ? "is-active" : ""} type="button" onClick={() => onTab("paper")}>
            试卷
          </button>
        </div>
        <button className="history-edit-button-react" type="button" onClick={toggleEditing}>
          {isEditing ? "取消" : "编辑"}
        </button>
        </header>

      <div className="history-filter-row-react">
        <div className="history-filter-group is-left">
          <button
            className={`history-filter-button-react ${openFilter === "time" ? "is-open" : ""}`}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setOpenFilter((current) => (current === "time" ? null : "time"));
            }}
          >
            <span>{getTimeFilterLabel(timeFilter)}</span>
            {openFilter === "time" ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {openFilter === "time" ? (
            <div className="history-filter-menu history-filter-menu-time" onClick={(event) => event.stopPropagation()}>
              {[
                ["all", "不限"],
                ["7d", "7天内"],
                ["30d", "30天内"],
                ["custom", "自定义"],
              ].map(([value, label]) => (
                <button
                  className={`${timeFilter === value ? "is-active" : ""} ${value === "custom" ? "has-arrow" : ""}`}
                  type="button"
                  key={value}
                  onClick={() => {
                    setTimeFilter(value as HistoryTimeFilter);
                    setOpenFilter(null);
                  }}
                >
                  <span>{label}</span>
                  {value === "custom" ? <ChevronRight size={14} /> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="history-filter-group is-right">
          <button
            className={`history-filter-button-react ${openFilter === "status" ? "is-open" : ""}`}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setOpenFilter((current) => (current === "status" ? null : "status"));
            }}
          >
            <span>{getStatusFilterLabel(statusFilter)}</span>
            {openFilter === "status" ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {openFilter === "status" ? (
            <div className="history-filter-menu history-filter-menu-status align-right" onClick={(event) => event.stopPropagation()}>
              {[
                ["all", "不限"],
                ["incomplete", "未完成"],
                ["completed", "已完成"],
              ].map(([value, label]) => (
                <button
                  className={statusFilter === value ? "is-active" : ""}
                  type="button"
                  key={value}
                  onClick={() => {
                    setStatusFilter(value as HistoryStatusFilter);
                    setOpenFilter(null);
                  }}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      </div>

      {historyTab === "paper" ? (
        <div className="history-record-list-react paper-record-list-react">
          {visiblePaperRecords.map((record) => (
            <div className={`history-record-row ${isEditing ? "is-editing" : ""}`} key={record.id}>
              {isEditing ? (
                <button
                  className={`history-select-check ${selectedRecordIds.includes(record.id) ? "is-selected" : ""}`}
                  type="button"
                  onClick={() => toggleSelectRecord(record.id)}
                  aria-label={`选择${record.title}`}
                >
                  {selectedRecordIds.includes(record.id) ? <Check size={14} /> : null}
                </button>
              ) : null}
              <article className="history-record-card-react paper-record-card-react">
                <div className="history-record-title-react">{record.title}</div>
                <div className="history-record-meta-row-react">
                  <span className="history-difficulty-chip-react">难度 {record.difficulty}</span>
                  <span className="history-record-date-react">{record.date}</span>
                  {record.status === "completed" ? (
                    <span className="history-record-score-react">{record.scoreText}</span>
                  ) : (
                    <span className="history-record-status-react">未完成</span>
                  )}
                </div>
              </article>
            </div>
          ))}
        </div>
      ) : (
        <div className="history-record-list-react">
          {visibleRecords.map((record) => (
            <div className={`history-record-row ${isEditing ? "is-editing" : ""}`} key={record.id}>
              {isEditing ? (
                <button
                  className={`history-select-check ${selectedRecordIds.includes(record.id) ? "is-selected" : ""}`}
                  type="button"
                  onClick={() => toggleSelectRecord(record.id)}
                  aria-label={`选择${record.title}`}
                >
                  {selectedRecordIds.includes(record.id) ? <Check size={14} /> : null}
                </button>
              ) : null}
              <button className="history-record-card-react" type="button" onClick={() => (isEditing ? toggleSelectRecord(record.id) : onOpenRecord(record.id))}>
                <div className="history-record-title-react">{record.title}</div>
                <div className="history-record-meta-row-react">
                  <span className="history-difficulty-chip-react">难度 {record.difficulty}</span>
                  <span className="history-record-date-react">{record.date}</span>
                  {record.status === "completed" ? (
                    <span className="history-record-progress-react">
                      {`共${record.totalQuestions}题，做对${record.correctCount}题`}
                    </span>
                  ) : (
                    <span className="history-record-status-react">未完成</span>
                  )}
                </div>
              </button>
            </div>
          ))}
        </div>
      )}
      {isEditing ? (
        <div className="history-edit-action-bar">
          <button
            className={`history-select-check large ${selectedRecordIds.length === currentVisibleIds.length && currentVisibleIds.length > 0 ? "is-selected" : ""}`}
            type="button"
            onClick={toggleSelectAllRecords}
            aria-label="全选"
          />
          <button className="history-edit-action-button" type="button" onClick={toggleSelectAllRecords}>
            全选
          </button>
          <button className="history-edit-delete-button" type="button" onClick={deleteSelectedRecords} disabled={!selectedRecordIds.length}>
            删除
          </button>
        </div>
      ) : null}
    </section>
  );
}

function renderHistoryTreeNodes(
  nodesToRender: HistoryReportNode[],
  expandedNodeIds: string[],
  onToggleNode: (nodeId: string) => void,
  depth = 1,
): React.ReactNode {
  return nodesToRender.map((node) => {
    const hasChildren = Boolean(node.children?.length);
    const isExpanded = hasChildren && expandedNodeIds.includes(node.id);
    const statusClass = `is-${node.status}`;

    return (
      <div className={`${hasChildren ? "history-report-node" : "history-report-leaf"} ${statusClass}`} key={node.id}>
        {hasChildren ? (
          <button className="history-report-tree-trigger" type="button" onClick={() => onToggleNode(node.id)}>
            <span className={`history-report-tree-toggle ${statusClass}`}>{isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}</span>
            <span className="history-report-tree-content">
              <span className="history-report-tree-title">{node.label}</span>
              <span className="history-report-tree-summary">
                {`共${node.totalQuestions}题，答对${node.correctCount}题，正确率${node.accuracyText}，用时：${node.durationText}`}
              </span>
            </span>
          </button>
        ) : (
          <div className="history-report-tree-trigger is-leaf">
            <span className={`history-report-tree-leaf-dot ${statusClass}`} />
            <span className="history-report-tree-content">
              <span className="history-report-tree-title">{node.label}</span>
              <span className="history-report-tree-summary">
                {`共${node.totalQuestions}题，答对${node.correctCount}题，正确率${node.accuracyText}，用时：${node.durationText}`}
              </span>
            </span>
          </div>
        )}
        {hasChildren && isExpanded ? <div className={`history-report-tree-children depth-${depth + 1}`}>{renderHistoryTreeNodes(node.children ?? [], expandedNodeIds, onToggleNode, depth + 1)}</div> : null}
      </div>
    );
  });
}

function parseDurationTextToSeconds(value: string) {
  const minuteMatch = value.match(/(\d+)分/);
  const secondMatch = value.match(/(\d+)秒/);
  const minutes = minuteMatch ? Number(minuteMatch[1]) : 0;
  const seconds = secondMatch ? Number(secondMatch[1]) : 0;
  return minutes * 60 + seconds;
}

function getHistoryNodeStatus(correctCount: number, totalQuestions: number): HistoryNodeStatus {
  const accuracy = totalQuestions > 0 ? correctCount / totalQuestions : 0;
  if (accuracy >= 0.8) return "mastered";
  if (accuracy >= 0.4) return "partial";
  return "weak";
}

function inferHistoryTargetAccuracy(moduleLabel: string) {
  if (moduleLabel.includes("言语")) return 79;
  if (moduleLabel.includes("判断")) return 80;
  if (moduleLabel.includes("数量")) return 70;
  if (moduleLabel.includes("常识")) return 68;
  if (moduleLabel.includes("政治")) return 78;
  if (moduleLabel.includes("资料")) return 78;
  return 75;
}

function findFirstWeakHistoryNode(nodesToSearch: HistoryReportNode[]): string | null {
  for (const node of nodesToSearch) {
    if (node.status === "weak") return node.label;
    if (node.children?.length) {
      const child = findFirstWeakHistoryNode(node.children);
      if (child) return child;
    }
  }
  return null;
}

function HistoryReportScreen({
  report,
  expandedNodeIds,
  onBack,
  onToggleNode,
}: {
  report: HistoryReportData | null;
  expandedNodeIds: string[];
  onBack: () => void;
  onToggleNode: (nodeId: string) => void;
}) {
  const [showShareSheet, setShowShareSheet] = useState(false);
  if (!report) {
    return (
      <section className="screen center-screen">
        <p>暂无历史报告</p>
        <button className="primary-action" type="button" onClick={onBack}>
          返回
        </button>
      </section>
    );
  }

  const totalSeconds = parseDurationTextToSeconds(report.record.durationText);
  const total = report.record.totalQuestions;
  const correct = report.record.correctCount;
  const wrong = Math.max(0, report.record.answeredCount - report.record.correctCount);
  const unanswered = Math.max(0, report.record.totalQuestions - report.record.answeredCount);
  const accuracy = Math.round((correct / Math.max(1, total)) * 100);
  const targetAccuracy = inferHistoryTargetAccuracy(report.record.moduleLabel);
  const statusKind = accuracy >= targetAccuracy ? "passed" : accuracy >= targetAccuracy - 12 ? "near" : "weak";
  const status = statusKind === "passed" ? "已达标" : statusKind === "near" ? "接近目标" : "需复盘";
  const weakNodeName = findFirstWeakHistoryNode(report.tree) ?? report.record.moduleLabel;
  const headline =
    statusKind === "passed"
      ? `本次已达标，可以继续推进「${report.record.moduleLabel}」下一组训练。`
      : statusKind === "near"
        ? `本次接近目标，建议优先处理「${weakNodeName}」。`
        : `本次未达标，问题集中在「${weakNodeName}」。`;
  const averageSeconds = total ? Math.round(totalSeconds / total) : 0;
  const estimatedAverage = 45;

  return (
    <section className="screen report-screen history-report-screen">
      <header className="topbar">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <ArrowLeft size={24} />
        </button>
        <h1>练习报告</h1>
        <button className="icon-button" type="button" aria-label="分享" onClick={() => setShowShareSheet(true)}>
          <Share2 size={20} />
        </button>
      </header>

      <section className={`report-conclusion status-${statusKind}`}>
        <div className="conclusion-head">
          <span>{status}</span>
          <div className="conclusion-rate">
            <small>正确率</small>
            <strong>{accuracy}%</strong>
          </div>
          <em>目标 {targetAccuracy}%</em>
        </div>
        <h2>{headline}</h2>
        <div className="report-meta">
          <span>练习类型：{report.record.moduleLabel}</span>
          <span>交卷时间：{report.record.completedAt ?? `${report.record.date} 11:41`}</span>
        </div>
      </section>

      <section className="report-block">
        <h2>
          <ListChecks size={22} />考试情况
        </h2>
        <div className="summary-strip">
          <MetricMini label="一共" value={`${total}题`} />
          <MetricMini label="答对" value={`${correct}题`} good />
          <MetricMini label="答错" value={`${wrong}题`} bad />
          <MetricMini label="未答" value={`${unanswered}题`} />
          <MetricMini label="均时" value={`${averageSeconds}秒`} />
        </div>
        <p className={averageSeconds > estimatedAverage * 1.15 ? "time-warning" : ""}>
          建议均时 {estimatedAverage} 秒/题，本次均时 {averageSeconds} 秒/题
          {averageSeconds > estimatedAverage * 1.15 ? "，需要压缩读题和排除时间。" : "，节奏基本可控。"}
        </p>
        <div className="history-report-node-legend">
          <span className="is-mastered">已达标</span>
          <span className="is-partial">部分达标</span>
          <span className="is-weak">未达标</span>
        </div>
        <div className="history-report-tree">{renderHistoryTreeNodes(report.tree, expandedNodeIds, onToggleNode)}</div>
      </section>

      <section className="report-block mistake-reasons">
        <h2>
          <Sparkles size={22} />智能点拨
        </h2>
        <SmartGuidanceCard />
      </section>

      <section className="report-block">
        <h2>
          <ClipboardList size={22} />答题卡
        </h2>
        <div className="legend">
          <span className="wrong">答错</span>
          <span className="right">答对</span>
          <span className="none">未答</span>
        </div>
        <div className="history-report-answer-card report-answer-grid">
          {report.answerStatuses.map((status, index) => (
            <span className={`history-report-answer-dot is-${status} ${status === "correct" ? "right" : status === "wrong" ? "wrong" : "none"}`} key={`${report.record.id}-dot-${index + 1}`}>
              {index + 1}
            </span>
          ))}
        </div>
      </section>
      {showShareSheet ? (
        <div className="sheet-backdrop report-share-backdrop" onClick={() => setShowShareSheet(false)}>
          <section className="report-share-sheet" onClick={(event) => event.stopPropagation()}>
            <div className="report-share-grid">
              <button className="report-share-item" type="button" onClick={() => setShowShareSheet(false)}>
                <span className="wechat">微</span>
                <strong>微信</strong>
              </button>
              <button className="report-share-item" type="button" onClick={() => setShowShareSheet(false)}>
                <span className="qq">Q</span>
                <strong>QQ</strong>
              </button>
            </div>
            <button className="report-share-cancel" type="button" onClick={() => setShowShareSheet(false)}>
              取消
            </button>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function FeaturePlaceholder({ title, subtitle, icon }: { title: string; subtitle: string; icon: React.ReactNode }) {
  return (
    <article className="feature-placeholder" aria-disabled="true">
      <div>
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </div>
      <span>{icon}</span>
      <small>即将上线</small>
    </article>
  );
}

function flattenVisibleTree(rootId: string, expanded: Set<string>, depth = 0): Array<{ node: KnowledgeNode; depth: number }> {
  const node = nodeMap.get(rootId);
  if (!node) return [];
  const rows = [{ node, depth }];
  if (expanded.has(rootId)) {
    getChildren(rootId).forEach((child) => {
      rows.push(...flattenVisibleTree(child.id, expanded, depth + 1));
    });
  }
  return rows;
}

function getFavoriteTimeLabel(filter: FavoriteTimeFilter) {
  if (filter === "7d") return "7天内";
  if (filter === "30d") return "30天内";
  if (filter === "custom") return "自定义";
  return "录入时间";
}

function getFavoriteSortLabel(sort: FavoriteSort) {
  return sort === "newest" ? "新添加在前" : "新添加在后";
}

function matchesFavoriteTimeFilter(item: FavoriteQuestionRecord, filter: FavoriteTimeFilter) {
  if (filter === "all" || filter === "custom") return true;
  const diffDays = Math.floor((Date.now() - new Date(item.addedAt).getTime()) / (1000 * 60 * 60 * 24));
  if (filter === "7d") return diffDays <= 7;
  return diffDays <= 30;
}

function buildFavoriteTree(favorites: FavoriteQuestionRecord[]) {
  const root = new Map<string, { label: string; questionIds: string[]; children: Map<string, any> }>();

  favorites.forEach((favorite) => {
    const question = questionMap.get(favorite.questionId);
    if (!question) return;
    const path = [question.section, question.type, question.topic, question.knowledge];
    let levelMap = root;
    let compositePath = "";
    path.forEach((label) => {
      compositePath = compositePath ? `${compositePath}::${label}` : label;
      if (!levelMap.has(label)) {
        levelMap.set(label, { label, questionIds: [], children: new Map() });
      }
      const current = levelMap.get(label)!;
      current.questionIds.push(favorite.questionId);
      levelMap = current.children;
    });
  });

  function mapToNodes(levelMap: Map<string, { label: string; questionIds: string[]; children: Map<string, any> }>, depth = 0, parentPath = ""): FavoriteTreeNode[] {
    return Array.from(levelMap.values()).map((item) => {
      const id = parentPath ? `${parentPath}::${item.label}` : item.label;
      const children = mapToNodes(item.children, depth + 1, id);
      return {
        id,
        label: item.label,
        depth,
        count: new Set(item.questionIds).size,
        questionIds: Array.from(new Set(item.questionIds)),
        children,
      };
    });
  }

  return mapToNodes(root);
}

function TreeRow({
  node,
  depth,
  expanded,
  storedSession,
  onOpen,
  onToggle,
  onResume,
}: {
  node: KnowledgeNode;
  depth: number;
  expanded: boolean;
  storedSession: PracticeSession | null;
  onOpen: () => void;
  onToggle: () => void;
  onResume: (session: PracticeSession) => void;
}) {
  const progress = getProgress(node.id);
  const count = getQuestionCount(node.id);
  const hasChildren = node.children.length > 0;
  const hasStored = storedSession?.nodeId === node.id;

  return (
    <div
      className={`tree-row depth-${depth} status-${progress.status}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen();
      }}
      style={{ "--depth": depth } as React.CSSProperties}
    >
      <button
        className={`tree-toggle ${expanded ? "expanded" : ""} ${hasChildren ? "" : "empty"}`}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          if (hasChildren) onToggle();
        }}
        aria-label={expanded ? "鏀惰捣" : "灞曞紑"}
      >
        {hasChildren ? expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} /> : <span />}
      </button>
      <div className="tree-main">
        <div className="tree-name-row">
          <strong>{node.name}</strong>
          <span>{statusLabel[progress.status]}</span>
        </div>
        <div className="mastery-moons" aria-label={`掌握度 ${progress.mastery}`}>
          {Array.from({ length: 5 }).map((_, index) => (
            <span className={progress.mastery >= (index + 1) * 18 ? "lit" : ""} key={index} />
          ))}
          <em>
            {progress.done}/{Math.max(count, progress.done, 1)}
          </em>
          <em>正确率 {getAccuracyText(node.id)}</em>
        </div>
      </div>
      {hasStored ? (
        <div className="tree-action">
          <button
            className="resume-link"
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onResume(storedSession);
            }}
          >
            继续上次
          </button>
          <ChevronRight className="row-chevron" size={18} />
        </div>
      ) : (
        <ChevronRight className="row-chevron" size={18} />
      )}
    </div>
  );
}

function loadFavoriteQuestions() {
  try {
    const raw = localStorage.getItem(favoritesStorageKey);
    if (!raw) return [] as FavoriteQuestionRecord[];
    const parsed = JSON.parse(raw) as FavoriteQuestionRecord[];
    return parsed.filter((item) => questionMap.has(item.questionId));
  } catch {
    return [] as FavoriteQuestionRecord[];
  }
}

function SettingsSheet({
  node,
  settings,
  storedSession,
  onSettings,
  onClose,
  onConfirm,
  onResume,
}: {
  node: KnowledgeNode;
  settings: PracticeSettings;
  storedSession: PracticeSession | null;
  onSettings: (settings: PracticeSettings) => void;
  onClose: () => void;
  onConfirm: () => void;
  onResume: (session: PracticeSession) => void;
}) {
  const questionCount = getQuestionCount(node.id);
  const storedForNode = storedSession?.nodeId === node.id ? storedSession : null;
  const questionCountIndex = Math.max(0, questionCountOptions.indexOf(settings.count));

  function patchSettings(patch: Partial<PracticeSettings>) {
    onSettings({ ...settings, ...patch });
  }

  function patchQuestionCount(nextIndex: number) {
    const safeIndex = Math.max(0, Math.min(questionCountOptions.length - 1, nextIndex));
    patchSettings({ count: questionCountOptions[safeIndex] });
  }

  return (
    <div className="sheet-backdrop">
      <section className="settings-sheet">
        <button className="sheet-close" type="button" onClick={onClose} aria-label="关闭">
          <X size={26} />
        </button>
        <h2>自定义刷题</h2>
        <p className="sheet-note">上次未完成的题组不受本次设置影响</p>

        {storedForNode ? (
          <button className="continue-banner" type="button" onClick={() => onResume(storedForNode)}>
            <Clock3 size={18} />
            继续上次：第 {storedForNode.currentIndex + 1}/{storedForNode.questionIds.length} 题
          </button>
        ) : null}

        <SettingBlock title="设置出题模式">
          <div className="segmented two">
            <ChoiceButton active={settings.mode === "practice"} label="做题模式" onClick={() => patchSettings({ mode: "practice" })} />
            <ChoiceButton active={settings.mode === "memorize"} label="背题模式" onClick={() => patchSettings({ mode: "memorize" })} />
          </div>
          <div className="mode-flow">
            {settings.mode === "practice" ? (
              <>
                <span>选择答案</span>
                <b />
                <span>自动下一题</span>
                <b />
                <span>答题卡交卷</span>
              </>
            ) : (
              <>
                <span>选择答案</span>
                <b />
                <span>即时解析</span>
                <b />
                <span>手动下一题</span>
              </>
            )}
          </div>
        </SettingBlock>

        <SettingBlock title="设置出题年份">
          <div className="segmented four">
            {[
              ["all", "不限"],
              ["3", "近3年"],
              ["5", "近5年"],
              ["10", "近10年"],
            ].map(([value, label]) => (
              <ChoiceButton
                key={value}
                active={settings.yearFilter === value}
                label={label}
                onClick={() => patchSettings({ yearFilter: value as YearFilter })}
              />
            ))}
          </div>
        </SettingBlock>

        <SettingBlock title="设置出题难度" helper="按全站正确率筛题，正确率越低通常越难">
          <div className="difficulty-presets">
            {difficultyOptions.map((option) => {
              const active = isSameRange(settings.difficultyRange, option.range);
              return (
                <button className={active ? "active" : ""} type="button" key={option.label} onClick={() => patchSettings({ difficultyRange: option.range })}>
                  <strong>{option.label}</strong>
                  <span>{option.hint}</span>
                  {active ? <Check size={16} /> : null}
                </button>
              );
            })}
          </div>
        </SettingBlock>

        <SettingBlock title="设置每组题的数量" helper="拖动滑条选择，自动吸附到固定题量">
          <div className="count-range-compact">
            <div className="count-range-head">
              <span>每组题量</span>
              <strong>{settings.count}道</strong>
            </div>
            <input
              className="count-range-input"
              type="range"
              min={0}
              max={questionCountOptions.length - 1}
              step={1}
              value={questionCountIndex}
              onChange={(event) => patchQuestionCount(Number(event.target.value))}
              aria-label="设置每组题量"
            />
            <div className="count-range-scale" aria-label="题量刻度">
              {questionCountOptions.map((count, index) => (
                <button className={settings.count === count ? "active" : ""} type="button" key={count} onClick={() => patchQuestionCount(index)}>
                  {count}
                </button>
              ))}
            </div>
          </div>
          <p className="available-count">当前范围可用 {questionCount} 道，题量不足时会先放宽难度再放宽年份。</p>
        </SettingBlock>

        <button className="primary-action" type="button" onClick={onConfirm}>
          确定
        </button>
      </section>
    </div>
  );
}

function SettingBlock({ title, helper, children }: { title: string; helper?: string; children: React.ReactNode }) {
  return (
    <section className="setting-block">
      <h3>
        {title}
        {helper ? <small>{helper}</small> : null}
      </h3>
      {children}
    </section>
  );
}

function ChoiceButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button className={`choice-button ${active ? "active" : ""}`} type="button" onClick={onClick}>
      <span>{label}</span>
      {active ? <Check size={18} /> : null}
    </button>
  );
}

function PracticeScreen({
  session,
  question,
  answer,
  answerFlash,
  showAnswerCard,
  showRest,
  showExitConfirm,
  showMoreMenu,
  annotationMode,
  onClose,
  onSaveExit,
  onCancelExit,
  onAnswer,
  onNext,
  onCard,
  onCloseCard,
  onRest,
  onCloseRest,
  onToggleMore,
  onCloseMore,
  onToggleMarked,
  onToggleFavorite,
  onToggleAnnotation,
  onCloseAnnotation,
  onAnnotations,
  onFontSize,
  onNightMode,
  onJump,
  onHandIn,
  onForceHandIn,
  onCancelHandIn,
  showHandInConfirm,
  initialDownloaded = false,
  onDownloadComplete,
  onOpenDownloaded,
  isFavorite = false,
}: {
  session: PracticeSession | null;
  question?: ReturnType<typeof questionMap.get>;
  answer?: PracticeSession["answers"][string];
  answerFlash: string | null;
  showAnswerCard: boolean;
  showRest: boolean;
  showExitConfirm: boolean;
  showMoreMenu: boolean;
  annotationMode: boolean;
  onClose: () => void;
  onSaveExit: () => void;
  onCancelExit: () => void;
  onAnswer: (optionKey: string) => void;
  onNext: () => void;
  onCard: () => void;
  onCloseCard: () => void;
  onRest: () => void;
  onCloseRest: () => void;
  onToggleMore: () => void;
  onCloseMore: () => void;
  onToggleMarked: () => void;
  onToggleFavorite: () => void;
  onToggleAnnotation: () => void;
  onCloseAnnotation: () => void;
  onAnnotations: (questionId: string, strokes: AnnotationStroke[]) => void;
  onFontSize: (fontSize: PracticeFontSize) => void;
  onNightMode: (nightMode: boolean) => void;
  onJump: (index: number) => void;
  onHandIn: () => void;
  onForceHandIn: () => void;
  onCancelHandIn: () => void;
  showHandInConfirm: boolean;
  initialDownloaded?: boolean;
  onDownloadComplete?: (session: PracticeSession) => void;
  onOpenDownloaded?: (session: PracticeSession) => void;
  isFavorite?: boolean;
}) {
  const [annotationTool, setAnnotationTool] = useState<"pen" | "eraser">("pen");
  const [redoStrokes, setRedoStrokes] = useState<Record<string, AnnotationStroke[]>>({});
  const [showDownloadPrompt, setShowDownloadPrompt] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [showDownloadToast, setShowDownloadToast] = useState(false);
  const downloadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (downloadTimeoutRef.current) clearTimeout(downloadTimeoutRef.current);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (downloadTimeoutRef.current) clearTimeout(downloadTimeoutRef.current);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setShowDownloadPrompt(false);
    setDownloading(false);
    setDownloaded(initialDownloaded);
    setShowDownloadToast(false);
  }, [initialDownloaded, session?.id]);

  useEffect(() => {
    if (!showDownloadToast) return;
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setShowDownloadToast(false);
    }, 1800);
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [showDownloadToast]);

  if (!session || !question) {
    return (
      <section className="screen center-screen">
        <p>当前题组暂无可用试题</p>
        <button className="primary-action" type="button" onClick={onClose}>
          返回
        </button>
      </section>
    );
  }
  const route = formatNodePath(session.nodeId, " > ");
  const activeSession = session;
  const reveal = session.settings.mode === "memorize" && Boolean(answer);
  const questionId = question.id;
  const marked = session.markedQuestionIds.includes(questionId);
  const favorite = isFavorite;
  const strokes = session.annotationStrokesByQuestionId[questionId] ?? [];
  const redoForQuestion = redoStrokes[questionId] ?? [];
  const fontSize = session.fontSize ?? "normal";
  const unanswered = session.questionIds.filter((questionId) => !session.answers[questionId]).length;

  function replaceStrokes(nextStrokes: AnnotationStroke[]) {
    onAnnotations(questionId, nextStrokes);
  }

  function addStroke(stroke: AnnotationStroke) {
    replaceStrokes([...strokes, stroke]);
    setRedoStrokes((current) => ({ ...current, [questionId]: [] }));
  }

  function undoStroke() {
    if (!strokes.length) return;
    const removed = strokes[strokes.length - 1];
    replaceStrokes(strokes.slice(0, -1));
    setRedoStrokes((current) => ({ ...current, [questionId]: [removed, ...(current[questionId] ?? [])] }));
  }

  function redoStroke() {
    if (!redoForQuestion.length) return;
    const [restored, ...rest] = redoForQuestion;
    replaceStrokes([...strokes, restored]);
    setRedoStrokes((current) => ({ ...current, [questionId]: rest }));
  }

  function clearStrokes() {
    if (!strokes.length) return;
    replaceStrokes([]);
    setRedoStrokes((current) => ({ ...current, [questionId]: [...strokes, ...(current[questionId] ?? [])] }));
  }

  function eraseAtPath(start: AnnotationPoint, end: AnnotationPoint) {
    const nextStrokes = eraseStrokesAtPath(strokes, start, end);
    if (nextStrokes !== strokes) replaceStrokes(nextStrokes);
    setRedoStrokes((current) => ({ ...current, [questionId]: [] }));
  }

  function handleDownloadPress() {
    if (downloading) return;
    if (downloaded) {
      onOpenDownloaded?.(activeSession);
      return;
    }
    setShowDownloadPrompt(true);
  }

  function handleStartDownload() {
    if (downloadTimeoutRef.current) clearTimeout(downloadTimeoutRef.current);
    setShowDownloadPrompt(false);
    setDownloading(true);
    downloadTimeoutRef.current = setTimeout(() => {
      setDownloading(false);
      setDownloaded(true);
      setShowDownloadToast(true);
      onDownloadComplete?.(activeSession);
    }, 900);
  }

  return (
    <section
      className={`screen practice-screen ${session.nightMode ? "night-practice" : ""} ${
        annotationMode ? "annotation-active" : ""
      }`}
    >
      <PracticeTopbar
        title={`专项智能练习（${route || session.nodeName}）`}
        progress={`${session.currentIndex + 1}/${session.questionIds.length}`}
        danger={reveal && !answer?.isCorrect}
        elapsedSeconds={session.elapsedSeconds}
        marked={marked}
        annotationMode={annotationMode}
        moreOpen={showMoreMenu}
        downloaded={downloaded}
        downloading={downloading}
        onClose={onClose}
        onRest={onRest}
        onDownload={handleDownloadPress}
        onToggleMarked={onToggleMarked}
        onToggleAnnotation={onToggleAnnotation}
        onCard={onCard}
        onToggleMore={onToggleMore}
        hideTimer={session.settings.mode === "memorize" && Boolean(answer)}
      />
      {showDownloadToast ? <div className="practice-toast">下载完成</div> : null}
      {showMoreMenu ? (
        <PracticeMoreMenu
          favorite={favorite}
          fontSize={fontSize}
          nightMode={session.nightMode}
          onToggleFavorite={onToggleFavorite}
          onFontSize={onFontSize}
          onNightMode={onNightMode}
          onClose={onCloseMore}
        />
      ) : null}

      {annotationMode ? (
        <AnnotationToolbar
          tool={annotationTool}
          canUndo={strokes.length > 0}
          canRedo={redoForQuestion.length > 0}
          onTool={setAnnotationTool}
          onClose={onCloseAnnotation}
          onUndo={undoStroke}
          onRedo={redoStroke}
          onClear={clearStrokes}
        />
      ) : null}

      <div className={`practice-workspace ${annotationMode ? "is-annotating" : ""}`}>
        <article className={`question-card font-${fontSize}`}>
          <span className="question-type">单选题</span>
          <h2>{question.stem}</h2>
          <div className="options">
            {question.options.map((option) => {
              const selected = answer?.selected === option.key || answerFlash === option.key;
              const correct = reveal && question.answer === option.key;
              const wrong = reveal && answer?.selected === option.key && answer.selected !== question.answer;
              return (
                <button
                  className={`option ${selected ? "selected" : ""} ${correct ? "correct" : ""} ${wrong ? "wrong" : ""}`}
                  type="button"
                  key={option.key}
                  onClick={() => onAnswer(option.key)}
                  disabled={annotationMode || (session.settings.mode === "memorize" && Boolean(answer))}
                >
                  <span>{option.key}</span>
                  {option.text}
                </button>
              );
            })}
          </div>
        </article>

        {reveal ? <AnalysisPanel question={question} answer={answer} /> : null}

        <AnnotationLayer
          active={annotationMode}
          tool={annotationTool}
          strokes={strokes}
          onStroke={addStroke}
          onErase={eraseAtPath}
        />
      </div>

      {session.settings.mode === "memorize" ? (
        <div className="bottom-action">
            <button className="primary-action" type="button" onClick={onNext}>
              {session.currentIndex >= session.questionIds.length - 1 ? "进入答题卡" : "下一题"}
            </button>
        </div>
      ) : null}

      {showAnswerCard ? (
        <AnswerCardSheet
          session={session}
          showConfirm={showHandInConfirm}
          onClose={onCloseCard}
          onJump={onJump}
          onHandIn={onHandIn}
          onForceHandIn={onForceHandIn}
          onCancelConfirm={onCancelHandIn}
        />
      ) : null}

      {showRest ? (
        <RestOverlay total={session.questionIds.length} unanswered={unanswered} onClose={onCloseRest} />
      ) : null}

      {showExitConfirm ? <ExitPracticeConfirm onContinue={onCancelExit} onSaveExit={onSaveExit} /> : null}
      {showDownloadPrompt ? <PracticeDownloadPrompt onClose={() => setShowDownloadPrompt(false)} onConfirm={handleStartDownload} /> : null}
    </section>
  );
}

function PracticeTopbar({
  title,
  progress,
  danger,
  elapsedSeconds = 0,
  marked = false,
  annotationMode = false,
  moreOpen = false,
  downloaded = false,
  downloading = false,
  onClose,
  onRest,
  onDownload,
  onToggleMarked,
  onToggleAnnotation,
  onCard,
  onToggleMore,
  hideTimer = false,
}: {
  title: string;
  progress: string;
  danger?: boolean;
  elapsedSeconds?: number;
  marked?: boolean;
  annotationMode?: boolean;
  moreOpen?: boolean;
  downloaded?: boolean;
  downloading?: boolean;
  onClose: () => void;
  onRest?: () => void;
  onDownload?: () => void;
  onToggleMarked?: () => void;
  onToggleAnnotation?: () => void;
  onCard: () => void;
  onToggleMore?: () => void;
  hideTimer?: boolean;
}) {
  return (
    <header className="practice-topbar">
      <div className="practice-tools">
        <button className="icon-button" type="button" onClick={onClose} aria-label="退出">
          <X size={26} />
        </button>
        {!hideTimer ? (
          <button className="timer-chip" type="button" onClick={onRest} aria-label="休息">
            <Clock3 size={18} /> {formatTimer(elapsedSeconds)}
          </button>
        ) : null}
        <div className="tool-icons">
          <button
            className={`icon-button download-toggle ${downloaded ? "ready active" : downloading ? "loading active" : ""}`}
            type="button"
            aria-label={downloaded ? "查看已下载资料" : "下载资料"}
            onClick={onDownload}
          >
            {downloaded ? (
              <span className="pdf-icon-badge" aria-hidden="true">
                <FileText size={20} />
                <i>PDF</i>
              </span>
            ) : downloading ? (
              <span className="download-loading-badge" aria-hidden="true">
                <RotateCcw size={18} />
                <i>下载中</i>
              </span>
            ) : (
              <Download size={20} />
            )}
          </button>
          <button
            className={`icon-button mark-toggle ${marked ? "active" : ""}`}
            type="button"
            aria-label={marked ? "取消标记" : "标记"}
            onClick={onToggleMarked}
          >
            <Bookmark size={20} fill={marked ? "currentColor" : "none"} />
          </button>
          <button
            className={`icon-button ${annotationMode ? "active" : ""}`}
            type="button"
            aria-label="批注"
            onClick={onToggleAnnotation}
          >
            <PenLine size={22} />
          </button>
          <button className="icon-button" type="button" aria-label="答题卡" onClick={onCard}>
            <ClipboardList size={22} />
          </button>
          <button
            className={`icon-button ${moreOpen ? "active" : ""}`}
            type="button"
            aria-label="更多"
            onClick={onToggleMore}
          >
            <MoreHorizontal size={22} />
          </button>
        </div>
      </div>
      <div className="practice-route">
        <span>{title}</span>
        <strong className={danger ? "danger" : ""}>{progress}</strong>
      </div>
    </header>
  );
}

function PracticeDownloadPrompt({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) {
  return (
    <div className="modal-backdrop practice-download-backdrop" onClick={onClose}>
      <section className="download-tip-modal" onClick={(event) => event.stopPropagation()}>
        <button className="download-tip-close" type="button" onClick={onClose} aria-label="关闭下载提示">
          <X size={18} />
        </button>
        <h2>下载提示</h2>
        <p>练习还可导出 15 次（每天 15 次）相同练习重复下载记 1 次。</p>
        <p>
          点击对应题库【练习】页面右上角
          <span className="download-tip-entry">
            <Grid2X2 size={14} />
            我的下载
          </span>
          中查看即可。
        </p>
        <button className="download-tip-action" type="button" onClick={onConfirm}>
          开始下载
        </button>
      </section>
    </div>
  );
}

function MarkBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`mark-badge ${compact ? "compact" : ""}`} aria-hidden="true">
      <Bookmark size={compact ? 10 : 12} fill="currentColor" />
    </span>
  );
}

function PracticeMoreMenu({
  favorite,
  fontSize,
  nightMode,
  onToggleFavorite,
  onFontSize,
  onNightMode,
}: {
  favorite: boolean;
  fontSize: PracticeFontSize;
  nightMode: boolean;
  onToggleFavorite: () => void;
  onFontSize: (fontSize: PracticeFontSize) => void;
  onNightMode: (nightMode: boolean) => void;
  onClose: () => void;
}) {
  return (
    <section className="practice-more-menu" aria-label="更多设置">
      <button className={`favorite-row ${favorite ? "active" : ""}`} type="button" onClick={onToggleFavorite}>
        <Star size={22} fill={favorite ? "currentColor" : "none"} />
        {favorite ? "取消收藏" : "收藏本题"}
      </button>
      <div className="font-switch" aria-label="字体大小">
        {[
          ["small", "Aa"],
          ["normal", "Aa"],
          ["large", "Aa"],
        ].map(([value, label]) => (
          <button
            className={`${fontSize === value ? "active" : ""} font-${value}`}
            type="button"
            key={value}
            onClick={() => onFontSize(value as PracticeFontSize)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="theme-switch" aria-label="日夜模式">
        <button className={!nightMode ? "active" : ""} type="button" onClick={() => onNightMode(false)}>
          日间
        </button>
        <button className={nightMode ? "active" : ""} type="button" onClick={() => onNightMode(true)}>
          夜间
        </button>
      </div>
    </section>
  );
}

function AnnotationToolbar({
  tool,
  canUndo,
  canRedo,
  onTool,
  onClose,
  onUndo,
  onRedo,
  onClear,
}: {
  tool: "pen" | "eraser";
  canUndo: boolean;
  canRedo: boolean;
  onTool: (tool: "pen" | "eraser") => void;
  onClose: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}) {
  return (
    <div className="annotation-toolbar">
      <button type="button" onClick={onClose} aria-label="关闭批注">
        <X size={25} />
      </button>
      <button className={tool === "pen" ? "active" : ""} type="button" onClick={() => onTool("pen")} aria-label="画笔">
        <Brush size={24} />
      </button>
      <button
        className={tool === "eraser" ? "active" : ""}
        type="button"
        onClick={() => onTool("eraser")}
        aria-label="橡皮"
      >
        <Eraser size={24} />
      </button>
      <button type="button" onClick={onUndo} disabled={!canUndo} aria-label="撤销">
        <Undo2 size={24} />
      </button>
      <button type="button" onClick={onRedo} disabled={!canRedo} aria-label="重做">
        <Redo2 size={24} />
      </button>
      <button type="button" onClick={onClear} disabled={!canUndo} aria-label="清空批注">
        <Trash2 size={24} />
      </button>
    </div>
  );
}

function strokePath(points: AnnotationStroke["points"]) {
  if (!points.length) return "";
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
}

const ERASER_RADIUS = 26;

function getDistanceSquared(left: AnnotationPoint, right: AnnotationPoint) {
  const deltaX = left.x - right.x;
  const deltaY = left.y - right.y;
  return deltaX * deltaX + deltaY * deltaY;
}

function getDistanceToSegmentSquared(point: AnnotationPoint, start: AnnotationPoint, end: AnnotationPoint) {
  const segmentX = end.x - start.x;
  const segmentY = end.y - start.y;
  const lengthSquared = segmentX * segmentX + segmentY * segmentY;
  if (lengthSquared === 0) return getDistanceSquared(point, start);
  const projection =
    ((point.x - start.x) * segmentX + (point.y - start.y) * segmentY) / lengthSquared;
  const ratio = Math.max(0, Math.min(1, projection));
  const closestPoint = {
    x: start.x + segmentX * ratio,
    y: start.y + segmentY * ratio,
  };
  return getDistanceSquared(point, closestPoint);
}

function eraseStrokesAtPath(
  strokes: AnnotationStroke[],
  eraseStart: AnnotationPoint,
  eraseEnd: AnnotationPoint,
  radius = ERASER_RADIUS,
) {
  const radiusSquared = radius * radius;
  const nextStrokes = strokes.flatMap((stroke) => {
    const survivors: AnnotationPoint[] = [];
    const fragments: AnnotationStroke[] = [];

    function flushFragment() {
      if (survivors.length >= 2) {
        fragments.push({
          ...stroke,
          id: `${stroke.id}-fragment-${fragments.length}`,
          points: [...survivors],
        });
      }
      survivors.length = 0;
    }

    for (let index = 0; index < stroke.points.length; index += 1) {
      const point = stroke.points[index];
      const hitOnPath = getDistanceToSegmentSquared(point, eraseStart, eraseEnd) <= radiusSquared;
      const hitOnStrokeSegment =
        index > 0 &&
        getDistanceToSegmentSquared(eraseStart, stroke.points[index - 1], point) <= radiusSquared;

      if (hitOnPath || hitOnStrokeSegment) {
        flushFragment();
        continue;
      }

      survivors.push(point);
    }

    flushFragment();
    return fragments;
  });

  return nextStrokes.length === strokes.length ? strokes : nextStrokes;
}

function AnnotationLayer({
  active,
  tool,
  strokes,
  onStroke,
  onErase,
}: {
  active: boolean;
  tool: "pen" | "eraser";
  strokes: AnnotationStroke[];
  onStroke: (stroke: AnnotationStroke) => void;
  onErase: (start: AnnotationPoint, end: AnnotationPoint) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draft, setDraft] = useState<AnnotationStroke | null>(null);
  const erasingPointerIdRef = useRef<number | null>(null);
  const erasingPointRef = useRef<AnnotationPoint | null>(null);

  useEffect(() => {
    if (!active) setDraft(null);
  }, [active]);

  function getPoint(event: PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function startStroke(event: PointerEvent<SVGSVGElement>) {
    if (!active) return;
    const point = getPoint(event);
    if (tool === "eraser") {
      event.preventDefault();
      erasingPointerIdRef.current = event.pointerId;
      erasingPointRef.current = point;
      onErase(point, point);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    setDraft({ id: `stroke-${Date.now()}`, points: [point], color: "#e45d44", width: 3 });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveStroke(event: PointerEvent<SVGSVGElement>) {
    if (tool === "eraser") {
      if (erasingPointerIdRef.current !== event.pointerId) return;
      event.preventDefault();
      const nextPoint = getPoint(event);
      const previousPoint = erasingPointRef.current ?? nextPoint;
      onErase(previousPoint, nextPoint);
      erasingPointRef.current = nextPoint;
      return;
    }
    if (!draft) return;
    const point = getPoint(event);
    setDraft({ ...draft, points: [...draft.points, point] });
  }

  function endStroke(event: PointerEvent<SVGSVGElement>) {
    if (tool === "eraser") {
      erasingPointerIdRef.current = null;
      erasingPointRef.current = null;
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      return;
    }
    if (!draft) return;
    if (draft.points.length > 1) onStroke(draft);
    setDraft(null);
    event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return (
    <svg
      className="annotation-layer"
      ref={svgRef}
      onPointerDown={startStroke}
      onPointerMove={moveStroke}
      onPointerUp={endStroke}
      onPointerCancel={endStroke}
      aria-hidden="true"
    >
      {[...strokes, ...(draft ? [draft] : [])].map((stroke) => (
        <path
          d={strokePath(stroke.points)}
          fill="none"
          key={stroke.id}
          stroke={stroke.color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={stroke.width}
        />
      ))}
    </svg>
  );
}

function AnswerCardSheet({
  session,
  showConfirm,
  onClose,
  onJump,
  onHandIn,
  onForceHandIn,
  onCancelConfirm,
}: {
  session: PracticeSession;
  showConfirm: boolean;
  onClose: () => void;
  onJump: (index: number) => void;
  onHandIn: () => void;
  onForceHandIn: () => void;
  onCancelConfirm: () => void;
}) {
  const summary = summarizeSession(session);
  const marked = new Set(session.markedQuestionIds);
  return (
    <div className="sheet-backdrop answer-card-backdrop" onClick={onClose}>
      <section className="answer-card-sheet" onClick={(event) => event.stopPropagation()}>
        <button className="sheet-close inline" type="button" onClick={onClose} aria-label="关闭答题卡">
          <X size={26} />
        </button>
        <h2>答题卡</h2>
        <p>
          已答 {summary.total - summary.unanswered} / {summary.total}，未答 {summary.unanswered}
        </p>
        <div className="answer-grid sheet-grid">
          {session.questionIds.map((questionId, index) => {
            const answered = Boolean(session.answers[questionId]);
            const isMarked = marked.has(questionId);
            return (
              <button
                className={`${answered ? "answered" : "empty"} ${index === session.currentIndex ? "current" : ""} ${
                  isMarked ? "marked" : ""
                }`}
                type="button"
                key={questionId}
                onClick={() => onJump(index)}
              >
                {index + 1}
                {isMarked ? <MarkBadge compact /> : null}
              </button>
            );
          })}
        </div>
        <div className="answer-legend">
          <span>
            <i className="answered" />已答
          </span>
          <span>
            <i />未答
          </span>
          <span>
            <MarkBadge compact />标记
          </span>
        </div>
        <button className="primary-action" type="button" onClick={onHandIn}>
          交卷
        </button>
        {showConfirm ? (
          <div className="modal-backdrop local-modal">
            <div className="confirm-modal">
              <h2>仍有 {summary.unanswered} 道未答</h2>
              <p>未答题会在报告中按未完成统计，也会进入错题解析序列。</p>
              <div>
                <button type="button" onClick={onCancelConfirm}>
                  继续检查
                </button>
                <button type="button" onClick={onForceHandIn}>
                  确认交卷
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function RestOverlay({ total, unanswered, onClose }: { total: number; unanswered: number; onClose: () => void }) {
  return (
    <div className="rest-overlay" onClick={onClose}>
      <section className="rest-card">
        <Coffee size={54} />
        <strong>休息一下，共 {total} 道题，还剩 {unanswered} 道未做</strong>
        <span>点击任意位置继续</span>
      </section>
    </div>
  );
}

function ExitPracticeConfirm({ onContinue, onSaveExit }: { onContinue: () => void; onSaveExit: () => void }) {
  return (
    <div className="modal-backdrop">
      <div className="confirm-modal">
        <h2>保存并退出？</h2>
        <p>当前题组会保留题单、答案、计时、标记、收藏和批注，下次可继续。</p>
        <div>
          <button type="button" onClick={onContinue}>
            继续做题
          </button>
          <button type="button" onClick={onSaveExit}>
            保存退出
          </button>
        </div>
      </div>
    </div>
  );
}

function AnalysisPanel({ question, answer }: { question: NonNullable<ReturnType<typeof questionMap.get>>; answer?: PracticeSession["answers"][string] }) {
  return (
    <section className="analysis-panel">
      <div className="answer-strip">
        <span>
          正确答案：<strong>{question.answer}</strong>
        </span>
        <span>
          你的答案：<strong className={answer?.isCorrect ? "good" : "bad"}>{answer?.selected ?? "未作答"}</strong>
        </span>
      </div>
      <div className="metric-grid">
        <Metric value={`${answer?.seconds ?? question.estimatedSeconds}秒`} label="答题用时" color="blue" />
        <Metric value={`${question.correctRate}%`} label="全站正确率" color="green" />
        <Metric value={question.wrongHotspot} label="易错项" color="red" />
      </div>
      <div className="text-analysis">
        <h3>文字解析</h3>
        <p>{stripHtml(question.analysis)}</p>
      </div>
      <div className="analysis-guidance-section">
        <div className="analysis-guidance-title">
          <Sparkles size={18} />
          <span>智能点拨</span>
        </div>
        <SmartGuidanceCard />
      </div>
      <div className="video-placeholder">
        <Lock size={20} />
        <strong>解析视频</strong>
        <p>视频讲解占位，后续接入会员内容与播放能力。</p>
      </div>
    </section>
  );
}

function Metric({ value, label, color }: { value: string; label: string; color: "blue" | "green" | "red" }) {
  return (
    <div className={`metric ${color}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function AnswerCardScreen({
  session,
  showConfirm,
  onBack,
  onJump,
  onHandIn,
  onForceHandIn,
  onCancelConfirm,
}: {
  session: PracticeSession | null;
  showConfirm: boolean;
  onBack: () => void;
  onJump: (index: number) => void;
  onHandIn: () => void;
  onForceHandIn: () => void;
  onCancelConfirm: () => void;
}) {
  if (!session) return null;
  const summary = summarizeSession(session);
  const marked = new Set(session.markedQuestionIds);
  return (
    <section className="screen answer-card-screen">
      <header className="topbar compact">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <X size={26} />
        </button>
        <span className="timer-chip">
          <Timer size={18} /> {formatSeconds(summary.seconds || 39)}
        </span>
        <h1>答题卡</h1>
      </header>
      <p className="card-route">专项智能练习（{session.nodeName}）-{session.settings.mode === "practice" ? "做题" : "背题"}</p>
      <div className="answer-grid">
        {session.questionIds.map((questionId, index) => {
          const answered = Boolean(session.answers[questionId]);
          const isMarked = marked.has(questionId);
          return (
            <button
              className={`${answered ? "answered" : "empty"} ${index === session.currentIndex ? "current" : ""} ${
                isMarked ? "marked" : ""
              }`}
              type="button"
              key={questionId}
              onClick={() => onJump(index)}
            >
              {index + 1}
              {isMarked ? <MarkBadge compact /> : null}
            </button>
          );
        })}
      </div>
      <div className="bottom-action">
        <button className="primary-action" type="button" onClick={onHandIn}>
          交卷
        </button>
      </div>
      {showConfirm ? (
        <div className="modal-backdrop">
          <div className="confirm-modal">
            <h2>仍有 {summary.unanswered} 道未答</h2>
            <p>未答题会在报告中按未完成统计，也会进入错题解析序列。</p>
            <div>
              <button type="button" onClick={onCancelConfirm}>
                继续检查
              </button>
              <button type="button" onClick={onForceHandIn}>
                确认交卷
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function SessionReportScreen({
  session,
  onBack,
  onOpenQuestion,
  onAllReview,
  onWrongReview,
  onWeakPractice,
  onSamplePractice,
}: {
  session: PracticeSession | null;
  onBack: () => void;
  onOpenQuestion: (questionId: string) => void;
  onAllReview: () => void;
  onWrongReview: () => void;
  onWeakPractice: (nodeId: string) => void;
  onSamplePractice: (nodeId: string, count: number) => void;
}) {
  const [cardFilter, setCardFilter] = useState<"wrong" | "all" | "unanswered" | "marked">("wrong");
  const [showShareSheet, setShowShareSheet] = useState(false);

  if (!session) {
    return (
      <section className="screen center-screen">
        <p>暂无练习报告</p>
        <button className="primary-action" type="button" onClick={onBack}>
          返回
        </button>
      </section>
    );
  }
  const conclusion = getSessionConclusion(session);
  const { summary, diagnostics } = conclusion;
  const averageSeconds = summary.total ? Math.round(summary.seconds / summary.total) : 0;
  const estimatedAverage = Math.round(
    session.questionIds.reduce((sum, questionId) => sum + (questionMap.get(questionId)?.estimatedSeconds ?? 45), 0) /
      Math.max(1, session.questionIds.length),
  );
  const weakNodeId = conclusion.mainIssue?.nodeId ?? session.nodeId;
  const filteredQuestionIds = session.questionIds.filter((questionId) => {
    const answer = session.answers[questionId];
    if (cardFilter === "wrong") return !answer || !answer.isCorrect;
    if (cardFilter === "unanswered") return !answer;
    if (cardFilter === "marked") return session.markedQuestionIds.includes(questionId);
    return true;
  });
  const visibleQuestionIds = filteredQuestionIds.length ? filteredQuestionIds : session.questionIds;

  return (
    <section className="screen report-screen">
      <header className="topbar">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <ArrowLeft size={24} />
        </button>
        <h1>练习报告</h1>
        <button className="icon-button" type="button" aria-label="分享" onClick={() => setShowShareSheet(true)}>
          <Share2 size={20} />
        </button>
      </header>

      <section className={`report-conclusion status-${conclusion.statusKind}`}>
        <div className="conclusion-head">
          <span>{conclusion.status}</span>
          <div className="conclusion-rate">
            <small>正确率</small>
            <strong>{summary.accuracy}%</strong>
          </div>
          <em>目标 {conclusion.targetAccuracy}%</em>
        </div>
        <h2>{conclusion.headline}</h2>
        <div className="report-meta">
          <span>练习类型：{session.nodeName}</span>
          <span>交卷时间：{formatDateTime(session.submittedAt)}</span>
        </div>
      </section>

      <section className="report-block">
        <h2>
          <ListChecks size={22} />考试情况
        </h2>
        <div className="summary-strip">
          <MetricMini label="一共" value={`${summary.total}题`} />
          <MetricMini label="答对" value={`${summary.correct}题`} good />
          <MetricMini label="答错" value={`${summary.wrong}题`} bad />
          <MetricMini label="未答" value={`${summary.unanswered}题`} />
          <MetricMini label="均时" value={`${averageSeconds}秒`} />
        </div>
        <p className={averageSeconds > estimatedAverage * 1.15 ? "time-warning" : ""}>
          建议均时 {estimatedAverage} 秒/题，本次均时 {averageSeconds} 秒/题
          {averageSeconds > estimatedAverage * 1.15 ? "，需要压缩读题和排除时间。" : "，节奏基本可控。"}
        </p>
      </section>

      <section className="report-block mistake-reasons">
        <h2>
          <Sparkles size={22} />智能点拨
        </h2>
        <SmartGuidanceCard />
      </section>

      <section className="report-block">
        <h2>
          <ClipboardList size={22} />答题卡
        </h2>
        <div className="report-filter-tabs">
          {[
            ["wrong", "错题"],
            ["all", "全部"],
            ["unanswered", "未答"],
            ["marked", "标记"],
          ].map(([value, label]) => (
            <button className={cardFilter === value ? "active" : ""} type="button" key={value} onClick={() => setCardFilter(value as typeof cardFilter)}>
              {label}
            </button>
          ))}
        </div>
        <div className="legend">
          <span className="none">未答</span>
          <span className="right">答对</span>
          <span className="wrong">答错</span>
        </div>
        <div className="report-answer-grid">
          {visibleQuestionIds.map((questionId) => {
            const answer = session.answers[questionId];
            const state = !answer ? "none" : answer.isCorrect ? "right" : "wrong";
            const index = session.questionIds.indexOf(questionId);
            const isMarked = session.markedQuestionIds.includes(questionId);
            return (
              <button className={`${state} ${isMarked ? "marked" : ""}`} type="button" key={questionId} onClick={() => onOpenQuestion(questionId)}>
                {index + 1}
                {isMarked ? <MarkBadge compact /> : null}
              </button>
            );
          })}
        </div>
        {!filteredQuestionIds.length ? <p className="empty-filter-tip">当前筛选暂无题目，已展示全部题目。</p> : null}
      </section>

      <section className="report-block knowledge-diagnosis">
        <h2>
          <Target size={22} />考点诊断
        </h2>
        <p>按本次题目所属考点统计，直接看哪里达标、哪里需要复盘。</p>
        <div className="diagnosis-list">
          {diagnostics.map((item, index) => (
            <article className={`diagnosis-row status-${item.statusKind}`} key={item.name}>
              <div className="diagnosis-head">
                <strong>
                  {item.name}
                  {index === 0 && item.priority > 1 ? <em>优先复盘</em> : null}
                </strong>
                <span>{item.status}</span>
              </div>
              {item.reasonTags.length ? (
                <div className="diagnosis-tags">
                  {item.reasonTags.map((tag) => (
                    <i key={tag}>{tag}</i>
                  ))}
                </div>
              ) : null}
              <div className="diagnosis-metrics">
                <span>
                  本次
                  <b>
                    {item.correct}/{item.total}
                  </b>
                </span>
                <span>
                  正确率<b>{item.accuracy}%</b>
                </span>
                <span>
                  目标
                  <b>{item.targetAccuracy}%</b>
                </span>
              </div>
              <div className="diagnosis-bar" aria-hidden="true">
                <i style={{ width: `${item.accuracy}%` }} />
                <em style={{ left: `${item.targetAccuracy}%` }} />
              </div>
              <div className="diagnosis-foot">
                <span>
                  掌握度{item.masteryBefore}% → {item.masteryAfter}%
                  <b className={item.delta >= 0 ? "up" : "down"}>
                    {item.delta >= 0 ? "+" : ""}
                    {item.delta}
                  </b>
                </span>
                <div className="diagnosis-foot-row">
                  <small>{item.advice}</small>
                  {item.statusKind === "low-sample" && item.nodeId ? (
                    <button type="button" onClick={() => onSamplePractice(item.nodeId as string, item.recommendedCount)}>
                      再来一套
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="report-actions">
        <button type="button" onClick={onWrongReview}>
          错题解析
        </button>
        <button type="button" onClick={onAllReview}>
          全部解析
        </button>
      </div>
      {showShareSheet ? (
        <div className="sheet-backdrop report-share-backdrop" onClick={() => setShowShareSheet(false)}>
          <section className="report-share-sheet" onClick={(event) => event.stopPropagation()}>
            <div className="report-share-grid">
              <button className="report-share-item" type="button" onClick={() => setShowShareSheet(false)}>
                <span className="wechat">微</span>
                <strong>微信</strong>
              </button>
              <button className="report-share-item" type="button" onClick={() => setShowShareSheet(false)}>
                <span className="qq">Q</span>
                <strong>QQ</strong>
              </button>
            </div>
            <button className="report-share-cancel" type="button" onClick={() => setShowShareSheet(false)}>
              取消
            </button>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function MetricMini({ label, value, good, bad }: { label: string; value: string; good?: boolean; bad?: boolean }) {
  return (
    <span className={good ? "good" : bad ? "bad" : ""}>
      {label}
      <strong>{value}</strong>
    </span>
  );
}

function ComingSoonModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onClose();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="coming-soon-toast" onClick={onClose}>
      <strong>即将上线</strong>
    </div>
  );
}

function SmartGuidanceCard() {
  const [showComingSoonModal, setShowComingSoonModal] = useState(false);

  return (
    <>
      <div className="smart-guidance-card">
        <strong>AI学习建议</strong>
        <p>练习后可以继续做两类点拨：对单题发起答疑，或针对错因做诊断，帮助你更快定位问题。</p>
        <div className="smart-guidance-actions">
          <button type="button" onClick={() => setShowComingSoonModal(true)}>
            单题答疑
          </button>
          <button type="button" onClick={() => setShowComingSoonModal(true)}>
            错因诊断
          </button>
        </div>
      </div>
      {showComingSoonModal ? <ComingSoonModal onClose={() => setShowComingSoonModal(false)} /> : null}
    </>
  );
}

function ReviewScreen({
  session,
  questionIds,
  index,
  onBack,
  onCard,
  onPrev,
  onNext,
  onTransferPractice,
}: {
  session: PracticeSession | null;
  questionIds: string[];
  index: number;
  onBack: () => void;
  onCard: () => void;
  onPrev: () => void;
  onNext: () => void;
  onTransferPractice: (nodeId: string) => void;
}) {
  const reviewSwipeStateRef = useRef<{ x: number; y: number; pointerId: number; swiping: boolean } | null>(null);
  const questionId = questionIds[index];
  const question = questionMap.get(questionId);
  const answer = session?.answers[questionId];
  if (!question || !session) return null;
  const transferNodeId =
    nodes.find((node) => node.level === "knowledge" && node.name === question.knowledge)?.id ??
    nodes.find((node) => node.level === "topic" && node.name === question.topic)?.id ??
    session.nodeId;

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    const target = event.target;
    if (target instanceof Element && target.closest("button, a, input, textarea, select, [role='button']")) {
      reviewSwipeStateRef.current = null;
      return;
    }
    reviewSwipeStateRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
      swiping: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const swipe = reviewSwipeStateRef.current;
    if (!swipe) return;
    const deltaX = event.clientX - swipe.x;
    const deltaY = event.clientY - swipe.y;
    if (Math.abs(deltaX) > 12 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (!swipe.swiping) {
        reviewSwipeStateRef.current = { ...swipe, swiping: true };
      }
      event.preventDefault();
    }
  }

  function clearSwipe(event: PointerEvent<HTMLElement>) {
    const pointerId = reviewSwipeStateRef.current?.pointerId;
    reviewSwipeStateRef.current = null;
    if (pointerId !== undefined && event.currentTarget.hasPointerCapture?.(pointerId)) {
      event.currentTarget.releasePointerCapture(pointerId);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    const swipe = reviewSwipeStateRef.current;
    if (!swipe) return;
    const deltaX = event.clientX - swipe.x;
    const deltaY = event.clientY - swipe.y;
    clearSwipe(event);
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    event.preventDefault();
    if (deltaX < 0) onNext();
    else onPrev();
  }

  return (
    <section
      className="screen practice-screen review-screen"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={clearSwipe}
    >
      <PracticeTopbar
        title={`专项智能练习（${session.nodeName}）-解析`}
        progress={`${index + 1}/${questionIds.length}`}
        danger={!answer?.isCorrect}
        onClose={onBack}
        onCard={onCard}
        hideTimer
      />
      <article className="question-card">
        <span className="question-type">单选题</span>
        <h2>{question.stem}</h2>
        <div className="options">
          {question.options.map((option) => (
            <button
              className={`option ${option.key === question.answer ? "correct" : ""} ${
                answer?.selected === option.key && option.key !== question.answer ? "wrong" : ""
              }`}
              type="button"
              key={option.key}
              disabled
            >
              <span>{option.key}</span>
              {option.text}
            </button>
          ))}
        </div>
      </article>
      <AnalysisPanel question={question} answer={answer} />
      <section
        className="review-transfer-card"
        role="button"
        tabIndex={0}
        onClick={() => onTransferPractice(transferNodeId)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onTransferPractice(transferNodeId);
          }
        }}
        aria-label="举一反三，去练习"
      >
        <div>
          <strong>举一反三</strong>
          <p>精选同考点同类型3道</p>
        </div>
        <button type="button" onClick={(event) => {
          event.stopPropagation();
          onTransferPractice(transferNodeId);
        }}>
          去练习
        </button>
      </section>
    </section>
  );
}

type SectionStatus = "weak" | "breakthrough" | "stable" | "lowVolume";

interface SectionFocusRow {
  name: string;
  targetAccuracy: number;
  mineAccuracy: number;
  targetSpeed: number;
  mineSpeed: number;
  note: string;
  status: SectionStatus;
  planNodeId: string;
  ctaText?: string;
}

interface SectionDrillNode {
  id: string;
  name: string;
  levelLabel: string;
  status: SectionStatus;
  count: number;
  summary: string;
  planNodeId?: string;
  targetAccuracy?: number;
  mineAccuracy?: number;
  targetSpeed?: number;
  mineSpeed?: number;
  children?: SectionDrillNode[];
}

interface ResolvedSectionDrillNode extends SectionDrillNode {
  count: number;
  status: SectionStatus;
  mineAccuracy: number;
  targetAccuracy: number;
  mineSpeed: number;
  targetSpeed: number;
  children?: ResolvedSectionDrillNode[];
}

function getDrillPlanNodeId(node: ResolvedSectionDrillNode): string | undefined {
  if (node.planNodeId) return node.planNodeId;
  if (!node.children?.length) return undefined;
  for (const child of node.children) {
    const resolved = getDrillPlanNodeId(child);
    if (resolved) return resolved;
  }
  return undefined;
}

interface ReportSection {
  id: string;
  name: string;
  status: SectionStatus;
  summary: string;
  planNodeId: string;
  actionText: string;
  weight: string;
  gap: string;
  accuracy: string;
  speed: string;
  currentScore: number;
  targetScore: number;
  focus?: SectionFocusRow[];
  drill?: SectionDrillNode[];
}

function countDrillLeaves(nodes: SectionDrillNode[]): number {
  return nodes.reduce((sum, node) => sum + (node.children?.length ? countDrillLeaves(node.children) : 1), 0);
}

function roundMetric(value: number) {
  return Math.round(value * 10) / 10;
}

function deriveDrillStatus(count: number, mineAccuracy: number, targetAccuracy: number, mineSpeed: number, targetSpeed: number): SectionStatus {
  if (count < 2 && mineAccuracy === 0 && mineSpeed === 0) return "lowVolume";
  if (mineAccuracy >= targetAccuracy && mineSpeed <= targetSpeed) return "stable";
  if (mineAccuracy >= targetAccuracy - 10 && mineSpeed <= targetSpeed + 8) return "breakthrough";
  return "weak";
}

function resolveDrillNode(node: SectionDrillNode): ResolvedSectionDrillNode {
  if (!node.children?.length) {
    const mineAccuracy = node.mineAccuracy ?? 0;
    const targetAccuracy = node.targetAccuracy ?? 0;
    const mineSpeed = node.mineSpeed ?? 0;
    const targetSpeed = node.targetSpeed ?? 0;
    return {
      ...node,
      count: node.count,
      mineAccuracy,
      targetAccuracy,
      mineSpeed,
      targetSpeed,
      status: node.status,
      children: undefined,
    };
  }

  const children = node.children.map(resolveDrillNode);
  const totalCount = children.reduce((sum, child) => sum + child.count, 0);
  const safeCount = Math.max(1, totalCount);
  const mineAccuracy = roundMetric(children.reduce((sum, child) => sum + child.mineAccuracy * child.count, 0) / safeCount);
  const targetAccuracy = roundMetric(children.reduce((sum, child) => sum + child.targetAccuracy * child.count, 0) / safeCount);
  const mineSpeed = roundMetric(children.reduce((sum, child) => sum + child.mineSpeed * child.count, 0) / safeCount);
  const targetSpeed = roundMetric(children.reduce((sum, child) => sum + child.targetSpeed * child.count, 0) / safeCount);
  return {
    ...node,
    count: totalCount,
    mineAccuracy,
    targetAccuracy,
    mineSpeed,
    targetSpeed,
    status: deriveDrillStatus(totalCount, mineAccuracy, targetAccuracy, mineSpeed, targetSpeed),
    children,
  };
}

function OverallReportScreen({
  predictedScore,
  graphNodeId,
  onBack,
  onGraphNode,
  onPlan,
}: {
  predictedScore: number;
  graphNodeId: string | null;
  onBack: () => void;
  onGraphNode: (nodeId: string | null) => void;
  onPlan: (nodeId: string, settingsPatch?: Partial<PracticeSettings>) => void;
}) {
  const sections: ReportSection[] = [
    {
      id: "sec-politics",
      name: "政治理论",
      status: "breakthrough",
      summary: "速度基本可控，但理论表述和常态化建设类题目准确率还没稳定过线。",
      planNodeId: "topic-govern",
      actionText: "优先补练常态化建设",
      weight: "20分",
      gap: "1.9分",
      accuracy: "我 64% / 目标 78%",
      speed: "我 48s / 目标 42s",
      currentScore: 66,
      targetScore: 78,
      drill: [
        {
          id: "politics-govern",
          name: "国家的常态化建设",
          levelLabel: "专题",
          status: "breakthrough",
          count: 2,
          summary: "高频政策建设主题，建议先看细分知识点。",
          children: [
            {
              id: "politics-party",
              name: "党的建设",
              levelLabel: "知识点",
              status: "breakthrough",
              count: 1,
              summary: "高频政策表述题，先稳住关键词和主旨归类。",
              mineAccuracy: 66,
              targetAccuracy: 80,
              mineSpeed: 47,
              targetSpeed: 40,
              planNodeId: "topic-govern",
            },
            {
              id: "politics-rule",
              name: "法治建设",
              levelLabel: "知识点",
              status: "breakthrough",
              count: 1,
              summary: "注意制度建设和依法治国相关概念边界。",
              mineAccuracy: 62,
              targetAccuracy: 78,
              mineSpeed: 49,
              targetSpeed: 43,
              planNodeId: "topic-govern",
            },
          ],
        },
        {
          id: "politics-major",
          name: "重大时事",
          levelLabel: "专题",
          status: "stable",
          count: 1,
          summary: "近期政策热点整体稳定，可按专题继续巩固。",
          children: [
            {
              id: "politics-plan",
              name: "五年规划",
              levelLabel: "知识点",
              status: "stable",
              count: 1,
              summary: "近期高频主题，保持政策框架感即可。",
              mineAccuracy: 64,
              targetAccuracy: 76,
              mineSpeed: 48,
              targetSpeed: 42,
              planNodeId: "topic-major",
            },
          ],
        },
      ],
    },
    {
      id: "sec-common",
      name: "常识判断",
      status: "breakthrough",
      summary: "正确率略低，速度基本可控，适合碎片化巩固。",
      planNodeId: "topic-biology",
      actionText: "补练人体与健康",
      weight: "15分",
      gap: "2.1分",
      accuracy: "我 55% / 目标 68%",
      speed: "我 38s / 目标 35s",
      currentScore: 55,
      targetScore: 68,
      drill: [
        {
          id: "common-science",
          name: "科技常识",
          levelLabel: "题型",
          status: "weak",
          count: 2,
          summary: "先从高频科技常识切入，再逐个知识点补样本。",
          children: [
            {
              id: "common-biology",
              name: "生物常识",
              levelLabel: "专题",
              status: "breakthrough",
              count: 1,
              summary: "高频常识，适合碎片化顺刷。",
              children: [
                {
                  id: "common-body",
                  name: "人体与健康",
                  levelLabel: "知识点",
                  status: "breakthrough",
                  count: 1,
                  summary: "先补高频基础概念，快速建立正确率。",
                  mineAccuracy: 58,
                  targetAccuracy: 72,
                  mineSpeed: 38,
                  targetSpeed: 34,
                  planNodeId: "topic-biology",
                },
              ],
            },
            {
              id: "common-tech",
              name: "科技概念辨析",
              levelLabel: "知识点",
              status: "weak",
              count: 1,
              summary: "信息面广，注意辨析题干限定词。",
              mineAccuracy: 53,
              targetAccuracy: 66,
              mineSpeed: 40,
              targetSpeed: 36,
              planNodeId: "section-common",
            },
          ],
        },
        {
          id: "common-law",
          name: "法律常识",
          levelLabel: "题型",
          status: "breakthrough",
          count: 1,
          summary: "常见法律关系和程序题可继续巩固。",
          children: [
            {
              id: "common-law-core",
              name: "法律关系与程序",
              levelLabel: "知识点",
              status: "breakthrough",
              count: 1,
              summary: "先补常见法律关系与程序题。",
              mineAccuracy: 57,
              targetAccuracy: 70,
              mineSpeed: 37,
              targetSpeed: 33,
              planNodeId: "section-common",
            },
          ],
        },
      ],
    },
    {
      id: "sec-language",
      name: "言语理解",
      status: "weak",
      summary: "正确率低于目标 24 个百分点，且平均用时偏慢。",
      planNodeId: "know-language-word",
      actionText: "优先补练实词辨析",
      weight: "32分",
      gap: "6.8分",
      accuracy: "我 58% / 目标 82%",
      speed: "我 72s / 目标 55s",
      currentScore: 38,
      targetScore: 82,
      drill: [
        {
          id: "language-cloze",
          name: "逻辑填空",
          levelLabel: "题型",
          status: "weak",
          count: 1,
          summary: "先从拖分最明显的逻辑填空切入。",
          children: [
            {
              id: "language-word-topic",
              name: "实词填空",
              levelLabel: "专题",
              status: "weak",
              count: 1,
              summary: "高频核心题型，建议继续下钻到知识点。",
              children: [
                {
                  id: "language-word",
                  name: "实词辨析",
                  levelLabel: "知识点",
                  status: "weak",
                  count: 1,
                  summary: "先压缩犹豫时间，再提升语境辨析准确率。",
                  mineAccuracy: 58,
                  targetAccuracy: 84,
                  mineSpeed: 72,
                  targetSpeed: 54,
                  planNodeId: "know-language-word",
                },
              ],
            },
          ],
        },
        {
          id: "language-sentence",
          name: "语句表达",
          levelLabel: "题型",
          status: "breakthrough",
          count: 1,
          summary: "语句表达拖分相对较轻，可继续按专题巩固。",
          children: [
            {
              id: "language-next-topic",
              name: "接语选择题",
              levelLabel: "专题",
              status: "breakthrough",
              count: 1,
              summary: "优先抓尾句落点和行文顺承关系。",
              children: [
                {
                  id: "language-infer",
                  name: "下文推断",
                  levelLabel: "知识点",
                  status: "breakthrough",
                  count: 1,
                  summary: "避免过度代入，先看尾句落点。",
                  mineAccuracy: 63,
                  targetAccuracy: 80,
                  mineSpeed: 61,
                  targetSpeed: 48,
                  planNodeId: "know-language-next",
                },
              ],
            },
          ],
        },
        {
          id: "language-read",
          name: "片段阅读",
          levelLabel: "题型",
          status: "weak",
          count: 1,
          summary: "片段阅读需继续下钻到题型核心能力。",
          children: [
            {
              id: "language-main-topic",
              name: "主旨概括题",
              levelLabel: "专题",
              status: "weak",
              count: 1,
              summary: "先稳住中心句提炼，再处理干扰项。",
              children: [
                {
                  id: "language-main",
                  name: "中心理解",
                  levelLabel: "知识点",
                  status: "weak",
                  count: 1,
                  summary: "提升主旨聚焦和同义替换识别。",
                  mineAccuracy: 61,
                  targetAccuracy: 82,
                  mineSpeed: 66,
                  targetSpeed: 52,
                  planNodeId: "know-language-main",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "sec-quant",
      name: "数量关系",
      status: "weak",
      summary: "正确率和速度同时拖分，优先补基础方程与常规模型。",
      planNodeId: "know-equation-basic",
      actionText: "优先补练基础方程",
      weight: "18分",
      gap: "4.2分",
      accuracy: "我 42% / 目标 70%",
      speed: "我 96s / 目标 75s",
      currentScore: 42,
      targetScore: 70,
      drill: [
        {
          id: "quant-math",
          name: "数学运算",
          levelLabel: "题型",
          status: "weak",
          count: 3,
          summary: "数量关系先统一收口到数学运算，再按模型细分。",
          children: [
            {
              id: "quant-equation-topic",
              name: "方程法",
              levelLabel: "专题",
              status: "weak",
              count: 1,
              summary: "基础方程是当前最优先补点。",
              children: [
                {
                  id: "quant-equation",
                  name: "基础方程",
                  levelLabel: "知识点",
                  status: "weak",
                  count: 1,
                  summary: "先稳住设未知数和等量关系列式，减少来回试算。",
                  mineAccuracy: 46,
                  targetAccuracy: 74,
                  mineSpeed: 98,
                  targetSpeed: 78,
                  planNodeId: "know-equation-basic",
                },
              ],
            },
            {
              id: "quant-engineering-topic",
              name: "工程问题",
              levelLabel: "专题",
              status: "weak",
              count: 1,
              summary: "优先统一效率口径，再代入合作过程。",
              children: [
                {
                  id: "quant-engineering",
                  name: "效率模型",
                  levelLabel: "知识点",
                  status: "breakthrough",
                  count: 1,
                  summary: "先写总量关系，减少套公式出错。",
                  mineAccuracy: 67,
                  targetAccuracy: 72,
                  mineSpeed: 80,
                  targetSpeed: 76,
                  planNodeId: "topic-equation",
                },
              ],
            },
            {
              id: "quant-travel-topic",
              name: "行程问题",
              levelLabel: "专题",
              status: "breakthrough",
              count: 1,
              summary: "先分辨相遇追及还是往返模型。",
              children: [
                {
                  id: "quant-travel",
                  name: "线段图建模",
                  levelLabel: "知识点",
                  status: "stable",
                  count: 1,
                  summary: "固定画线段图提速，减少条件遗漏。",
                  mineAccuracy: 74,
                  targetAccuracy: 68,
                  mineSpeed: 68,
                  targetSpeed: 72,
                  planNodeId: "type-math",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: "sec-logic",
      name: "判断推理",
      status: "stable",
      summary: "速度达标，正确率接近目标，保持训练即可。",
      planNodeId: "know-fold-face",
      actionText: "巩固图形推理",
      weight: "30分",
      gap: "0.8分",
      accuracy: "我 72% / 目标 80%",
      speed: "我 62s / 目标 65s",
      currentScore: 72,
      targetScore: 80,
      drill: [
        {
          id: "logic-graph",
          name: "图形推理",
          levelLabel: "题型",
          status: "stable",
          count: 1,
          summary: "图形推理整体稳定，可继续看专题巩固。",
          children: [
            {
              id: "logic-fold",
              name: "折纸题",
              levelLabel: "专题",
              status: "stable",
              count: 1,
              summary: "保持立体想象规律识别的稳定性。",
              children: [
                {
                  id: "logic-fold-face",
                  name: "相对面判断",
                  levelLabel: "知识点",
                  status: "stable",
                  count: 1,
                  summary: "保持规律识别的稳定性。",
                  mineAccuracy: 74,
                  targetAccuracy: 82,
                  mineSpeed: 62,
                  targetSpeed: 58,
                  planNodeId: "know-fold-face",
                },
              ],
            },
          ],
        },
        {
          id: "logic-define",
          name: "定义判断",
          levelLabel: "题型",
          status: "breakthrough",
          count: 1,
          summary: "定义判断接近目标，但继续下钻更有针对性。",
          children: [
            {
              id: "logic-law",
              name: "法学定义",
              levelLabel: "专题",
              status: "breakthrough",
              count: 1,
              summary: "注意定义边界和排除项。",
              children: [
                {
                  id: "logic-law-core",
                  name: "定义要件匹配",
                  levelLabel: "知识点",
                  status: "breakthrough",
                  count: 1,
                  summary: "先抓核心要件，再排除非必要条件。",
                  mineAccuracy: 70,
                  targetAccuracy: 81,
                  mineSpeed: 64,
                  targetSpeed: 60,
                  planNodeId: "know-definition-core",
                },
              ],
            },
          ],
        },
        {
          id: "logic-analogy",
          name: "类比推理",
          levelLabel: "题型",
          status: "stable",
          count: 1,
          summary: "类比推理节奏较稳，保持即可。",
          children: [
            {
              id: "logic-analogy-core",
              name: "词项关系辨析",
              levelLabel: "知识点",
              status: "stable",
              count: 1,
              summary: "保持关系分类稳定，避免被表层词义干扰。",
              mineAccuracy: 72,
              targetAccuracy: 78,
              mineSpeed: 62,
              targetSpeed: 64,
              planNodeId: "sec-logic",
            },
          ],
        },
      ],
    },
    {
      id: "sec-data",
      name: "资料分析",
      status: "lowVolume",
      summary: "样本不足，先刷 8 题建立速度和正确率判断。",
      planNodeId: "know-data-ratio",
      actionText: "先刷比重变化 8 题",
      weight: "20分",
      gap: "样本不足",
      accuracy: "样本不足",
      speed: "先建样本",
      currentScore: 18,
      targetScore: 72,
      drill: [
        {
          id: "data-analysis",
          name: "综合分析",
          levelLabel: "题型",
          status: "lowVolume",
          count: 2,
          summary: "资料分析先按计算专题建样本，再判断薄弱点。",
          children: [
            {
              id: "data-ratio-topic",
              name: "比重",
              levelLabel: "专题",
              status: "lowVolume",
              count: 1,
              summary: "先补样本再判断是否拖分。",
              children: [
                {
                  id: "data-ratio",
                  name: "比重变化",
                  levelLabel: "知识点",
                  status: "lowVolume",
                  count: 1,
                  summary: "先补样本再判高低。",
                  mineAccuracy: 0,
                  targetAccuracy: 78,
                  mineSpeed: 0,
                  targetSpeed: 35,
                  planNodeId: "know-data-ratio",
                },
              ],
            },
            {
              id: "data-average-topic",
              name: "平均数",
              levelLabel: "专题",
              status: "lowVolume",
              count: 1,
              summary: "建立基础公式与估算习惯。",
              children: [
                {
                  id: "data-average",
                  name: "平均数比较",
                  levelLabel: "知识点",
                  status: "lowVolume",
                  count: 1,
                  summary: "题量不足，先完成一轮摸底。",
                  mineAccuracy: 0,
                  targetAccuracy: 76,
                  mineSpeed: 0,
                  targetSpeed: 38,
                  planNodeId: "know-data-average",
                },
              ],
            },
          ],
        },
      ],
    },
  ];

  const priorities = [
    { id: "know-language-word", title: "言语理解 · 实词辨析", gain: "可追回 6.8 分", reason: "板块权重高，正确率差 24%，速度慢 17 秒", count: 10 },
    { id: "know-equation-basic", title: "数量关系 · 基础方程", gain: "可追回 4.2 分", reason: "正确率和速度双拖分，先补基础模型", count: 8 },
    { id: "know-data-ratio", title: "资料分析 · 比重变化", gain: "先建立估算", reason: "高频高权重但样本不足，不直接判弱", count: 8 },
  ] as const;

  const selectedSection = sections.find((section) => section.id === graphNodeId) ?? null;
  const detailSection = selectedSection;
  const detailDrillNodes = useMemo(() => (detailSection?.drill ?? []).map(resolveDrillNode), [detailSection]);
  const [detailExpandedIds, setDetailExpandedIds] = useState<string[]>([]);
  const radarCenter = 160;
  const radarRadius = 102;
  const radarLabelRadius = 134;
  const radarLevels = [0.2, 0.4, 0.6, 0.8, 1];
  const polarToPoint = (angle: number, radius: number) => ({
    x: radarCenter + Math.cos(angle) * radius,
    y: radarCenter + Math.sin(angle) * radius,
  });
  const radarSections = sections.map((section, index) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / sections.length;
    const currentPoint = polarToPoint(angle, radarRadius * (section.currentScore / 100));
    const targetPoint = polarToPoint(angle, radarRadius * (section.targetScore / 100));
    const labelPoint = polarToPoint(angle, radarLabelRadius);
    const horizontal = Math.cos(angle);
    const labelAlign = horizontal > 0.24 ? "align-right" : horizontal < -0.24 ? "align-left" : "align-center";
    return {
      ...section,
      angle,
      currentPoint,
      targetPoint,
      labelPoint,
      labelAlign,
    };
  });
  const buildRadarPolygon = (ratio: number) =>
    radarSections
      .map((section) => {
        const point = polarToPoint(section.angle, radarRadius * ratio);
        return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
      })
      .join(" ");
  const currentPolygon = radarSections.map((section) => `${section.currentPoint.x.toFixed(1)},${section.currentPoint.y.toFixed(1)}`).join(" ");
  const targetPolygon = radarSections.map((section) => `${section.targetPoint.x.toFixed(1)},${section.targetPoint.y.toFixed(1)}`).join(" ");
  const [showRadarInfo, setShowRadarInfo] = useState(false);

  useEffect(() => {
    setDetailExpandedIds([]);
  }, [detailSection?.id]);

  function renderBarPair(
    mine: number,
    target: number,
    labelMine: string,
    labelTarget: string,
    status: SectionStatus,
    mineClass = "mine",
    targetClass = "target",
  ) {
    const minePercent = Math.min(100, Math.max(0, mine));
    const targetPercent = Math.min(100, Math.max(0, target));
    const groupLabel = labelMine.includes("速度") ? "速度对比" : "正确率对比";
    return (
      <div className="section-point-bars">
        <div className="section-point-bar-head">
          <em>
            <span className="comparison-summary">
              <b className={mineClass}>{labelMine} {minePercent}{labelMine.includes("速度") ? "s" : "%"}</b>
              <i>/</i>
              <b className={targetClass}>{labelTarget} {targetPercent}{labelTarget.includes("速度") ? "s" : "%"}</b>
            </span>
          </em>
        </div>
        <div className={`comparison-strip status-${status}`} aria-hidden="true">
          <b className={targetClass} style={{ width: `${targetPercent}%` }} />
          <i className={mineClass} style={{ width: `${minePercent}%` }} />
          <span className={`comparison-cursor target status-${status}`} style={{ left: `${targetPercent}%` }} />
          <span className={`comparison-cursor mine status-${status}`} style={{ left: `${minePercent}%` }} />
        </div>
      </div>
    );
  }

  function getFocusStatusLabel(status: SectionStatus) {
    if (status === "stable") return "已掌握";
    if (status === "breakthrough" || status === "lowVolume") return "部分达标";
    return "薄弱项";
  }

  function toggleDetailNode(nodeId: string) {
    setDetailExpandedIds((current) => (current.includes(nodeId) ? current.filter((id) => id !== nodeId) : [...current, nodeId]));
  }

  function renderDrillNodes(nodesToRender: ResolvedSectionDrillNode[], depth = 0): React.ReactNode {
    return nodesToRender.map((node) => {
      const hasChildren = Boolean(node.children?.length);
      const expanded = hasChildren && detailExpandedIds.includes(node.id);
      const isLeaf = !hasChildren;
      return (
        <div className={`section-drill-node depth-${depth} status-${node.status}`} key={node.id}>
          <button
            className="section-drill-trigger"
            type="button"
            onClick={() => {
              if (hasChildren) {
                toggleDetailNode(node.id);
                return;
              }
              if (node.planNodeId) onPlan(node.planNodeId, { ...defaultSettings, count: 6, mode: "practice" });
            }}
          >
            <span className={`section-drill-toggle ${expanded ? "is-expanded" : ""}`}>
              {hasChildren ? (expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />) : <Target size={12} />}
            </span>
            <div className="section-drill-copy">
              <div className="section-drill-title-row">
                <strong>{node.name}</strong>
                <span className={`section-drill-status status-${node.status}`}>{getFocusStatusLabel(node.status)}</span>
              </div>
            </div>
            <div className="section-drill-meta">
              {getDrillPlanNodeId(node) ? (
                <button
                  className="section-point-cta inline"
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPlan(getDrillPlanNodeId(node) as string, { ...defaultSettings, count: 6, mode: "practice" });
                  }}
                >
                  再来一套
                </button>
              ) : null}
            </div>
          </button>
          <div className="section-drill-metrics">
            {renderBarPair(node.mineAccuracy, node.targetAccuracy, "我的正确率", "目标正确率", node.status)}
            {renderBarPair(node.mineSpeed, node.targetSpeed, "我的速度", "目标速度", node.status)}
          </div>
          {expanded ? (
            <div className="section-drill-children">
              <p className="section-drill-summary">{node.summary}</p>
              {node.children ? renderDrillNodes(node.children, depth + 1) : null}
            </div>
          ) : null}
          {isLeaf ? (
            <div className="section-drill-leaf">
              <p className="section-drill-summary">{node.summary}</p>
            </div>
          ) : null}
        </div>
      );
    });
  }

  return (
    <section className="screen overall-screen admission-report-screen">
      <header className="admission-topbar">
        <button className="icon-button" type="button" onClick={onBack} aria-label="返回">
          <ArrowLeft size={22} />
        </button>
        <div>
          <h1>用户报告</h1>
        </div>
      </header>

      <section className="admission-hero">
        <div className="admission-kicker">
          <span>目标考试</span>
          <b>2027 湖南省考 · 行测学科</b>
        </div>
        <div className="admission-headline">
          <div className="admission-score-pair">
            <div className="score-card current">
              <span>我的预测分</span>
              <strong>{predictedScore || 38}</strong>
            </div>
            <div className="score-card target">
              <span>稳妥目标分</span>
              <strong>78</strong>
            </div>
          </div>
          <div className="admission-gap-callout">
            <span>还差</span>
            <strong>{Math.max(0, 78 - (predictedScore || 38))} 分</strong>
            <em>需追回</em>
          </div>
          <p>稳妥目标 = 学科历史进面参考 72 分 + 安全冗余；预测分由板块得分进度、正确率、速度综合估算。</p>
        </div>
      </section>

      <section className="admission-card">
        <div className="admission-section-title">
          <h2>
            <Target size={18} />板块综合诊断
          </h2>
          <span>点击板块查看对应诊断</span>
        </div>
        <section className="section-diagnosis-shell">
          <div className="section-radar-card">
        <div className="section-radar-head">
          <div>
            <strong>六板块综合达标度</strong>
            <p>综合考虑板块得分进度、正确率、速度，先看哪块拖分，再展开对应诊断。</p>
          </div>
              <div className="section-radar-legend">
                <span className="target">目标</span>
              <span className="current">我的</span>
            </div>
          </div>
          <div className="section-radar-stage">
            <svg viewBox="0 0 320 320" aria-label="板块雷达图">
              <defs>
                <linearGradient id="radar-fill-current" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3f73f6" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#3f73f6" stopOpacity="0.16" />
                </linearGradient>
              </defs>
              {radarLevels.map((ratio) => (
                <polygon
                  key={ratio}
                  className="radar-grid-level"
                  points={buildRadarPolygon(ratio)}
                />
              ))}
              {radarSections.map((section) => {
                const axisPoint = polarToPoint(section.angle, radarRadius);
                return (
                  <line
                    key={`${section.id}-axis`}
                    className="radar-axis-line"
                    x1={radarCenter}
                    y1={radarCenter}
                    x2={axisPoint.x}
                    y2={axisPoint.y}
                  />
                );
              })}
              <polygon className="radar-polygon target" points={targetPolygon} />
              <polygon className="radar-polygon current" points={currentPolygon} fill="url(#radar-fill-current)" />
              {radarSections.map((section) => (
                <circle
                  key={`${section.id}-target`}
                  className="radar-point"
                  cx={section.targetPoint.x}
                  cy={section.targetPoint.y}
                  r={4}
                  style={{ opacity: 0.45, fill: "rgba(63, 115, 246, 0.42)" }}
                />
              ))}
              {radarSections.map((section) => (
                <circle
                  key={`${section.id}-current`}
                  className={`radar-point status-${section.status}${section.id === selectedSection?.id ? " active" : ""}`}
                  cx={section.currentPoint.x}
                  cy={section.currentPoint.y}
                  r={section.id === selectedSection?.id ? 6 : 5}
                  onClick={() => onGraphNode(section.id === selectedSection?.id ? null : section.id)}
                />
              ))}
            </svg>
            {radarSections.map((section) => (
              <button
                key={section.id}
                className={`radar-label-button ${section.labelAlign} ${section.id === selectedSection?.id ? "active" : ""}`}
                type="button"
                style={{ left: `${section.labelPoint.x}px`, top: `${section.labelPoint.y}px` }}
                onClick={() => onGraphNode(section.id === selectedSection?.id ? null : section.id)}
              >
                {section.name}
              </button>
            ))}
            <p>点击雷达点或板块标签，展开对应板块诊断。</p>
          </div>
          <button className="radar-formula-trigger" type="button" onClick={() => setShowRadarInfo((current) => !current)}>
            <Info size={14} />
            评分怎么算
            {showRadarInfo ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {showRadarInfo ? (
            <div className="radar-formula-card">
              <strong>雷达图得分说明</strong>
              <p>每个板块按得分进度、正确率、速度综合映射到 0-100 分，目标值代表稳妥达标线。</p>
              <ul>
                <li>蓝色实心面表示当前表现，浅色外轮廓表示目标要求。</li>
                <li>靠外的点位代表更接近目标，靠内则说明仍有追分空间。</li>
                <li>样本不足的板块会在详情里单独标注，避免误判。</li>
              </ul>
            </div>
          ) : null}
        </div>

          <section className={`section-detail-panel ${detailSection ? `status-${detailSection.status}` : "is-collapsed"}`}>
            {detailSection ? (
              <>
                <div className="section-detail-top">
                  <div>
                    <span className="section-detail-kicker">已选板块</span>
                    <h3>{detailSection.name}</h3>
                    <p>{detailSection.summary}</p>
                  </div>
                  <div className="section-detail-aside">
                    <div className="section-detail-pager" aria-label="板块切换">
                      {radarSections.map((section) => (
                        <button
                          key={section.id}
                          type="button"
                          className={section.id === detailSection.id ? "active" : ""}
                          aria-label={`查看${section.name}详情`}
                          onClick={() => onGraphNode(section.id === selectedSection?.id ? null : section.id)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="section-detail-summary">
                  <MetricMini label="板块权重" value={detailSection.weight} />
                  <MetricMini label="目标分差" value={detailSection.gap} bad={detailSection.status === "weak"} />
                  <MetricMini label="正确率" value={detailSection.accuracy} bad={detailSection.status === "weak"} />
                  <MetricMini label="速度" value={detailSection.speed} bad={detailSection.status === "weak"} />
                </div>
                <div className="section-detail-strip">
                  <span className={`status-${detailSection.status}`}>知识树支线 {countDrillLeaves(detailDrillNodes)} 个</span>
                  <span>按专项知识树层层展开，先看题型，再看专题，最后落到知识点。</span>
                </div>
                <div className="section-drill-list">
                  {renderDrillNodes(detailDrillNodes)}
                </div>
                <div className="section-detail-actions">
                  <button className="section-detail-collapse" type="button" onClick={() => onGraphNode(detailSection.id)}>
                    收起详情
                  </button>
                </div>
              </>
            ) : (
              <div className="section-detail-collapsed">
                <strong>点击雷达图查看板块诊断</strong>
              </div>
            )}
          </section>
        </section>
      </section>

      <section className="admission-card priority-card">
        <div className="admission-section-title">
          <h2>
            <Sparkles size={18} />提分优先级
          </h2>
          <span>按提分价值排序</span>
        </div>
        <div className="admission-priority-list">
          {priorities.map((item, index) => (
            <button className="admission-priority-row status-weak" type="button" key={item.id} onClick={() => onPlan(item.id, { count: item.count, mode: "practice" })}>
              <span>{index + 1}</span>
              <div>
                <strong>{item.title}</strong>
                <p>{item.reason}</p>
              </div>
              <div className="admission-priority-side">
                <strong>{item.gain}</strong>
                <b>提分训练</b>
              </div>
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}

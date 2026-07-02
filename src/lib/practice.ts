import { abilities, nodes, questions, targetExam } from "../data/mock";
import type {
  AnswerRecord,
  AnnotationStroke,
  KnowledgeNode,
  PracticeFontSize,
  PracticeSession,
  PracticeSettings,
  Question,
  UserAbility,
} from "../types";

export const nodeMap = new Map(nodes.map((node) => [node.id, node]));
export const questionMap = new Map(questions.map((question) => [question.id, question]));
export const abilityMap = new Map(abilities.map((ability) => [ability.nodeId, ability]));

export function getNodePath(nodeId: string): KnowledgeNode[] {
  const path: KnowledgeNode[] = [];
  let current = nodeMap.get(nodeId);
  while (current) {
    path.unshift(current);
    current = current.parentId ? nodeMap.get(current.parentId) : undefined;
  }
  return path;
}

export function getDescendantIds(nodeId: string): string[] {
  const node = nodeMap.get(nodeId);
  if (!node) return [];
  return [node.id, ...node.children.flatMap((childId) => getDescendantIds(childId))];
}

export function getQuestionNodeId(question: Question): string | undefined {
  const match = nodes.find((node) => node.level === "knowledge" && node.name === question.knowledge);
  return match?.id;
}

export function questionBelongsToNode(question: Question, nodeId: string) {
  const descendantIds = new Set(getDescendantIds(nodeId));
  const knowledgeId = getQuestionNodeId(question);
  if (knowledgeId && descendantIds.has(knowledgeId)) return true;
  const pathNames = getNodePath(nodeId)
    .filter((node) => node.level !== "root")
    .map((node) => node.name);
  const values = [question.section, question.type, question.topic, question.knowledge];
  return pathNames.every((part, index) => values[index] === part);
}

export function getQuestionsForNode(nodeId: string) {
  return questions.filter((question) => questionBelongsToNode(question, nodeId));
}

export function getQuestionCount(nodeId: string) {
  return getQuestionsForNode(nodeId).length;
}

export function getProgress(nodeId: string) {
  const ability = abilityMap.get(nodeId);
  const total = Math.max(getQuestionCount(nodeId), ability?.done ?? 0, 1);
  return {
    done: ability?.done ?? 0,
    total,
    accuracy: ability?.done ? Math.round((ability.correct / ability.done) * 100) : 0,
    mastery: ability?.mastery ?? 18,
    status: ability?.status ?? "lowVolume",
  };
}

function filterByYear(question: Question, yearFilter: PracticeSettings["yearFilter"]) {
  if (yearFilter === "all") return true;
  const minYear = 2026 - Number(yearFilter) + 1;
  return question.year >= minYear;
}

function scoreQuestion(question: Question, nodeId: string, settings: PracticeSettings) {
  const knowledgeNode = nodes.find((node) => node.name === question.knowledge);
  const ability = knowledgeNode ? abilityMap.get(knowledgeNode.id) : undefined;
  const lowMasteryBoost = ability ? 100 - ability.mastery : 60;
  const unfinishedBoost = ability && ability.done < 3 ? 35 : 0;
  const wrongBoost = ability && ability.done > 0 && ability.correct / ability.done < 0.6 ? 24 : 0;
  const frequencyBoost = knowledgeNode ? knowledgeNode.frequency * 5 : 15;
  const targetMid = (settings.difficultyRange[0] + settings.difficultyRange[1]) / 2;
  const difficultyMatch = 100 - Math.abs(question.correctRate - targetMid);
  const nodeDepthBoost = questionBelongsToNode(question, nodeId) ? 20 : 0;
  return lowMasteryBoost + unfinishedBoost + wrongBoost + frequencyBoost + difficultyMatch * 0.35 + nodeDepthBoost;
}

export function generateQuestionIds(nodeId: string, settings: PracticeSettings) {
  const testedNodeIds = new Set(targetExam.testedNodeIds);
  const inScope = questions.filter((question) => {
    const questionNodeId = getQuestionNodeId(question);
    return questionBelongsToNode(question, nodeId) && (!questionNodeId || testedNodeIds.has(questionNodeId));
  });

  const [minDifficulty, maxDifficulty] = settings.difficultyRange;
  let filtered = inScope.filter(
    (question) =>
      filterByYear(question, settings.yearFilter) &&
      question.correctRate >= minDifficulty &&
      question.correctRate <= maxDifficulty,
  );

  if (filtered.length < settings.count) {
    filtered = inScope.filter((question) => filterByYear(question, settings.yearFilter));
  }
  if (filtered.length < settings.count) {
    filtered = inScope;
  }
  if (filtered.length < settings.count) {
    const parentPool = questions.filter((question) => question.section === getNodePath(nodeId)[0]?.name);
    filtered = [...new Map([...filtered, ...parentPool].map((question) => [question.id, question])).values()];
  }

  return filtered
    .sort((left, right) => scoreQuestion(right, nodeId, settings) - scoreQuestion(left, nodeId, settings))
    .slice(0, settings.count)
    .map((question) => question.id);
}

export function createSession(nodeId: string, settings: PracticeSettings): PracticeSession {
  const node = nodeMap.get(nodeId);
  const questionIds = generateQuestionIds(nodeId, settings);
  return {
    id: `session-${Date.now()}`,
    nodeId,
    nodeName: node?.name ?? "专项练习",
    settings,
    questionIds,
    currentIndex: 0,
    answers: {},
    markedQuestionIds: [],
    favoriteQuestionIds: [],
    annotationStrokesByQuestionId: {},
    fontSize: "normal",
    nightMode: false,
    startedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    questionStartedAt: 0,
    lastActiveAt: new Date().toISOString(),
  };
}

export function normalizeSession(session: PracticeSession): PracticeSession {
  return {
    ...session,
    markedQuestionIds: session.markedQuestionIds ?? [],
    favoriteQuestionIds: session.favoriteQuestionIds ?? [],
    annotationStrokesByQuestionId: session.annotationStrokesByQuestionId ?? {},
    fontSize: (session.fontSize ?? "normal") as PracticeFontSize,
    nightMode: session.nightMode ?? false,
    elapsedSeconds: session.elapsedSeconds ?? 0,
    questionStartedAt: session.questionStartedAt ?? session.elapsedSeconds ?? 0,
    lastActiveAt: session.lastActiveAt ?? new Date().toISOString(),
  };
}

export function recordAnswer(session: PracticeSession, questionId: string, selected: string, seconds?: number): PracticeSession {
  const question = questionMap.get(questionId);
  const prior = session.answers[questionId];
  const answer: AnswerRecord = {
    questionId,
    selected,
    isCorrect: question?.answer === selected,
    seconds: Math.max(1, Math.round(seconds ?? prior?.seconds ?? (question?.estimatedSeconds ?? 40))),
  };
  return {
    ...session,
    answers: {
      ...session.answers,
      [questionId]: answer,
    },
  };
}

export function setQuestionAnnotations(
  session: PracticeSession,
  questionId: string,
  strokes: AnnotationStroke[],
): PracticeSession {
  return {
    ...session,
    annotationStrokesByQuestionId: {
      ...session.annotationStrokesByQuestionId,
      [questionId]: strokes,
    },
  };
}

export function submitSession(session: PracticeSession): PracticeSession {
  const answeredSeconds = Object.values(session.answers).reduce((sum, answer) => sum + answer.seconds, 0);
  const fallbackSeconds = Math.max(session.elapsedSeconds, session.questionIds.length * 5, answeredSeconds);
  return {
    ...session,
    submittedAt: new Date().toISOString(),
    elapsedSeconds: fallbackSeconds,
    lastActiveAt: new Date().toISOString(),
  };
}

export function summarizeSession(session: PracticeSession) {
  const records = session.questionIds.map((questionId) => session.answers[questionId]);
  const correct = records.filter((answer) => answer?.isCorrect).length;
  const answered = records.filter(Boolean).length;
  const wrong = records.filter((answer) => answer && !answer.isCorrect).length;
  const unanswered = session.questionIds.length - answered;
  const seconds = session.elapsedSeconds || records.reduce((sum, answer) => sum + (answer?.seconds ?? 0), 0);
  const accuracy = session.questionIds.length ? Math.round((correct / session.questionIds.length) * 100) : 0;
  return { total: session.questionIds.length, correct, wrong, unanswered, seconds, accuracy };
}

export function formatSeconds(seconds: number) {
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}分${rest}秒`;
}

export function getAbility(nodeId: string): UserAbility {
  const ability = abilityMap.get(nodeId);
  if (ability) return ability;
  const progress = getProgress(nodeId);
  return {
    nodeId,
    done: progress.done,
    correct: Math.round((progress.accuracy / 100) * progress.done),
    recentDone: 0,
    recentAccuracy: progress.accuracy,
    mastery: progress.mastery,
    status: progress.status,
  };
}

export function estimatePredictedScore() {
  const sectionNodes = nodes.filter((node) => node.level === "section" && node.isTested);
  const weighted = sectionNodes.reduce((sum, node) => {
    const ability = getAbility(node.id);
    return sum + node.scoreWeight * (ability.mastery / 100);
  }, 0);
  const max = sectionNodes.reduce((sum, node) => sum + node.scoreWeight, 0);
  return Math.round((weighted / max) * targetExam.totalScore);
}

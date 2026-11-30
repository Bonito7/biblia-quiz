import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, PlayCircle, RotateCcw, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories, questions } from "../lib/quizData";
import { useTranslation } from "../lib/i18n";
import { useTranslatedQuestions } from "../lib/content";
import { useAuth } from "../lib/AuthContext";
import QuizCard from "../components/QuizCard";

// Clé localStorage pour une session en cours
export function sessionKey(phone, categoryId, difficulty) {
  const prefix = phone ? `bq_session_${phone}` : "bq_session_guest";
  return `${prefix}_${categoryId}_${difficulty}`;
}

export default function Quiz() {
  const navigate = useNavigate();
  const { categoryId } = useParams();
  const urlParams = new URLSearchParams(window.location.search);
  const difficulty = urlParams.get('difficulty') || 'debutant';
  const { lang, t } = useTranslation();
  const { phone } = useAuth();

  const category = categories.find(c => c.id === categoryId);
  const { content: translated } = useTranslatedQuestions(lang, categoryId);
  const allQuestions = (translated && translated[categoryId]) || questions[categoryId] || {};
  const categoryQuestions = allQuestions[difficulty] || [];

  const SESS_KEY = sessionKey(phone, categoryId, difficulty);

  // Lire la session sauvegardée
  const savedSession = (() => {
    try { return JSON.parse(localStorage.getItem(SESS_KEY)); } catch { return null; }
  })();

  const savedAnsweredCount = savedSession?.answers?.length || 0;
  const savedNextIndex = Math.max(savedSession?.currentQuestion || 0, savedAnsweredCount);

  const [resumePrompt, setResumePrompt] = useState(
    Boolean(savedSession && savedNextIndex > 0 && savedNextIndex < categoryQuestions.length)
  );
  const [currentQuestion, setCurrentQuestion] = useState(
    resumePrompt ? savedNextIndex : 0
  );
  const [answers, setAnswers] = useState(
    resumePrompt ? (savedSession.answers || []) : []
  );
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);

  // Sauvegarder la progression à chaque changement de question ou réponse
  useEffect(() => {
    if (categoryQuestions.length === 0) return;
    if (resumePrompt) return; // Ne pas écraser pendant qu'on affiche le prompt
    if (currentQuestion === 0 && answers.length === 0) return;
    try {
      localStorage.setItem(SESS_KEY, JSON.stringify({
        categoryId,
        difficulty,
        currentQuestion: Math.max(currentQuestion, answers.length),
        answers,
        savedAt: new Date().toISOString(),
      }));
    } catch (e) { /* quota */ }
  }, [currentQuestion, answers, SESS_KEY, categoryId, difficulty, categoryQuestions.length, resumePrompt]);

  const startFresh = () => {
    setCurrentQuestion(0);
    setAnswers([]);
    setSelectedAnswer(null);
    setShowResult(false);
    setResumePrompt(false);
    localStorage.removeItem(SESS_KEY);
  };

  const resumeSession = () => {
    setResumePrompt(false);
  };

  const handleAnswer = (answerIdx) => {
    setSelectedAnswer(answerIdx);
    setShowResult(true);
    setAnswers(prev => [...prev, answerIdx]);
  };

  const handleNext = () => {
    if (currentQuestion < categoryQuestions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
      setSelectedAnswer(null);
      setShowResult(false);
    } else {
      // Quiz terminé : effacer la session et naviguer vers les résultats
      localStorage.removeItem(SESS_KEY);
      const allAnswers = [...answers];
      const score = allAnswers.reduce((acc, ans, idx) => {
        return acc + (categoryQuestions[idx] && ans === categoryQuestions[idx].correct ? 1 : 0);
      }, 0);
      navigate(`/results?category=${categoryId}&score=${score}&total=${categoryQuestions.length}&difficulty=${difficulty}`);
    }
  };

  if (!category || categoryQuestions.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <p className="text-muted-foreground mb-4">{t("quiz.categoryNotFound")}</p>
        <Button onClick={() => navigate("/")}>{t("notFound.home")}</Button>
      </div>
    );
  }

  // Écran de reprise
  if (resumePrompt) {
    const progress = Math.round((currentQuestion / categoryQuestions.length) * 100);
    const answeredCount = answers.length;
    const currentScore = answers.reduce((acc, ans, idx) => {
      return acc + (categoryQuestions[idx] && ans === categoryQuestions[idx].correct ? 1 : 0);
    }, 0);
    const scorePercent = answeredCount > 0 ? Math.round((currentScore / answeredCount) * 100) : 0;

    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary mb-2">
          <PlayCircle className="w-8 h-8" />
        </div>
        <h2 className="font-heading text-2xl font-bold">{t("quiz.resumeTitle")}</h2>
        <p className="text-muted-foreground">
          {t("quiz.resumeDesc", {
            question: currentQuestion + 1,
            total: categoryQuestions.length,
            percent: progress,
          })}
        </p>

        {answeredCount > 0 && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {t("quiz.currentScore", {
                score: currentScore,
                answered: answeredCount,
                percent: scorePercent,
              })}
            </span>
          </div>
        )}

        <div className="w-full bg-muted rounded-full h-2 max-w-xs mx-auto">
          <div
            className="h-2 rounded-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button size="lg" className="gap-2 rounded-xl" onClick={resumeSession}>
            <PlayCircle className="w-4 h-4" />
            {t("quiz.resume")}
          </Button>
          <Button size="lg" variant="outline" className="gap-2 rounded-xl" onClick={startFresh}>
            <RotateCcw className="w-4 h-4" />
            {t("quiz.restartFresh")}
          </Button>
        </div>
      </div>
    );
  }

  const question = categoryQuestions[currentQuestion];

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {t(`categories.${category.id}.name`)}
        </button>
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xs font-medium px-3 py-1 rounded-full bg-muted text-muted-foreground"
        >
          {t(`difficulty.${difficulty}`)}
        </motion.span>
      </div>

      <AnimatePresence mode="wait">
        <QuizCard
          key={currentQuestion}
          question={question}
          questionIndex={currentQuestion}
          totalQuestions={categoryQuestions.length}
          selectedAnswer={selectedAnswer}
          onAnswer={handleAnswer}
          showResult={showResult}
        />
      </AnimatePresence>

      {showResult && (
        <div className="mt-6 flex justify-end">
          <Button onClick={handleNext} size="lg" className="gap-2 rounded-xl px-6">
            {currentQuestion < categoryQuestions.length - 1 ? t("quiz.nextQuestion") : t("quiz.seeResults")}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Trophy, Medal, TrendingUp, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import PullToRefresh from "../components/PullToRefresh";
import { categories, difficulties, questions } from "../lib/quizData";
import { sessionKey } from "./Quiz";
import { useTranslation } from "../lib/i18n";
import { useAuth } from "../lib/AuthContext";

function scoresKey(phone) {
  return phone ? `bibliaQuiz_scores_${phone}` : "bibliaQuiz_scores";
}

function loadInProgressSessions(phone) {
  const list = [];
  for (const cat of categories) {
    for (const diff of difficulties) {
      try {
        const raw = localStorage.getItem(sessionKey(phone, cat.id, diff.id));
        if (!raw) continue;
        const data = JSON.parse(raw);
        const catQuestions = questions[cat.id]?.[diff.id] || [];
        const total = catQuestions.length;
        const answers = Array.isArray(data?.answers) ? data.answers : [];
        const nextIndex = Math.max(data?.currentQuestion || 0, answers.length);
        if (total === 0 || nextIndex <= 0 || nextIndex >= total) continue;
        const currentScore = answers.reduce((acc, ans, idx) => {
          return acc + (catQuestions[idx] && ans === catQuestions[idx].correct ? 1 : 0);
        }, 0);
        list.push({
          categoryId: cat.id,
          difficulty: diff.id,
          answered: answers.length,
          nextQuestion: nextIndex,
          total,
          progress: Math.round((nextIndex / total) * 100),
          score: currentScore,
          scorePercent: answers.length > 0 ? Math.round((currentScore / answers.length) * 100) : 0,
          savedAt: data.savedAt || null,
        });
      } catch {
        // Ignore corrupted session entries
      }
    }
  }
  return list.sort((a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime());
}

export default function Scores() {
  const [scores, setScores] = useState([]);
  const [inProgress, setInProgress] = useState([]);
  const [loading, setLoading] = useState(true);
  const { t, locale } = useTranslation();
  const { phone } = useAuth();

  const fetchScores = useCallback(async () => {
    try {
      const key = scoresKey(phone);
      // Migration : si des scores existent sous la clé anonyme et qu'on est connecté,
      // on les absorbe dans le profil et on vide la clé anonyme.
      if (phone) {
        const legacy = JSON.parse(localStorage.getItem("bibliaQuiz_scores") || "[]");
        if (legacy.length > 0) {
          const existing = JSON.parse(localStorage.getItem(key) || "[]");
          const merged = [...legacy, ...existing]
            .sort((a, b) => new Date(b.created_date).getTime() - new Date(a.created_date).getTime())
            .slice(0, 200);
          localStorage.setItem(key, JSON.stringify(merged));
          localStorage.removeItem("bibliaQuiz_scores");
        }
      }
      const data = JSON.parse(localStorage.getItem(key) || "[]");
      setScores(data);
      setInProgress(loadInProgressSessions(phone));
    } catch {
      setScores([]);
      setInProgress([]);
    }
  }, [phone]);

  useEffect(() => {
    fetchScores().finally(() => setLoading(false));
  }, [fetchScores]);

  // Le nom de catégorie est stocké traduit au moment du quiz : on traduit
  // l'id si possible, sinon on retombe sur le nom enregistré.
  const categoryName = useCallback((entry) => {
    if (entry.categoryId) return t(`categories.${entry.categoryId}.name`);
    return entry.category;
  }, [t]);

  const bestByCategory = scores.reduce((acc, s) => {
    const key = s.categoryId || s.category;
    if (!acc[key] || s.percentage > acc[key].percentage) {
      acc[key] = s;
    }
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <PullToRefresh onRefresh={fetchScores}>
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-14">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-10"
      >
        <div className="w-12 h-12 mx-auto rounded-xl bg-primary/10 flex items-center justify-center mb-4">
          <Trophy className="w-6 h-6 text-primary" />
        </div>
        <h1 className="font-heading text-3xl font-bold mb-2">{t("scores.yourScores")}</h1>
        <p className="text-muted-foreground text-sm">{t("scores.trackProgress")}</p>
      </motion.div>

      {/* Quiz en cours */}
      {inProgress.length > 0 && (
        <div className="mb-8">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <PlayCircle className="w-4 h-4 text-primary" />
            {t("scores.inProgressTitle")}
          </h2>
          <div className="space-y-3">
            {inProgress.map((item) => (
              <div
                key={`${item.categoryId}_${item.difficulty}`}
                className="bg-card border border-primary/25 rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-semibold truncate">{t(`categories.${item.categoryId}.name`)}</p>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                      {t(`difficulty.${item.difficulty}`)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">
                    {t("scores.inProgressStats", {
                      question: item.nextQuestion,
                      total: item.total,
                      score: item.score,
                      answered: item.answered,
                      percent: item.scorePercent,
                    })}
                  </p>
                  <div className="w-full bg-muted rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full bg-primary transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
                <Link to={`/quiz/${item.categoryId}?difficulty=${item.difficulty}`} className="shrink-0">
                  <Button size="sm" className="gap-1.5 rounded-lg">
                    <PlayCircle className="w-3.5 h-3.5" />
                    {t("quiz.resume")}
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {scores.length === 0 && inProgress.length === 0 ? (
        <div className="text-center py-16">
          <Medal className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <p className="text-muted-foreground">{t("scores.noScores")}</p>
          <p className="text-sm text-muted-foreground/70 mt-1">{t("scores.playQuiz")}</p>
        </div>
      ) : (
        <>
          {/* Best scores */}
          {Object.keys(bestByCategory).length > 0 && (
            <div className="mb-8">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                {t("scores.bestScores")}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(bestByCategory).map(([cat, s], i) => (
                  <motion.div
                    key={cat}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="bg-card border border-border/50 rounded-xl p-4 flex items-center gap-3"
                  >
                    <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="font-heading text-lg font-bold text-primary">{s.percentage}%</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{categoryName(s)}</p>
                      <p className="text-xs text-muted-foreground">{s.score}/{s.total_questions} {t("scores.goodAnswers")}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* History */}
          {scores.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                {t("scores.history")}
              </h2>
              <div className="space-y-2">
                {scores.map((s, i) => (
                  <motion.div
                    key={s.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center gap-3 py-3 px-4 rounded-xl border border-border/30 hover:bg-muted/30 transition-colors"
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      s.percentage >= 80 ? "bg-emerald-100 text-emerald-700" :
                      s.percentage >= 50 ? "bg-amber-100 text-amber-700" :
                      "bg-red-100 text-red-600"
                    }`}>
                      {s.percentage}%
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{categoryName(s)}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(s.created_date).toLocaleDateString(locale, {
                          day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
                        })}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">{s.score}/{s.total_questions}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
    </PullToRefresh>
  );
}

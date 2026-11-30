import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Trophy, RotateCcw, Home, Star, Award, Frown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories } from "../lib/quizData";
import { useTranslation } from "../lib/i18n";
import { useAuth } from "../lib/AuthContext";

function scoresKey(phone) {
  return phone ? `bibliaQuiz_scores_${phone}` : "bibliaQuiz_scores";
}

export default function Results() {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const categoryId = params.get("category");
  const score = parseInt(params.get("score") || "0");
  const total = parseInt(params.get("total") || "0");
  const difficulty = params.get("difficulty") || "debutant";
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const [saved, setSaved] = useState(false);
  const { lang, t } = useTranslation();
  const { phone } = useAuth();

  const category = categories.find(c => c.id === categoryId);
  const categoryName = category ? t(`categories.${category.id}.name`) : null;

  useEffect(() => {
    if (!saved && category && total > 0 && categoryName) {
      try {
        const key = scoresKey(phone);
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const newEntry = {
          id: Date.now().toString(),
          category: categoryName,
          categoryId,
          difficulty,
          lang,
          score,
          total_questions: total,
          percentage,
          created_date: new Date().toISOString()
        };
        existing.unshift(newEntry);
        // Keep last 200 entries max
        if (existing.length > 200) existing.splice(200);
        localStorage.setItem(key, JSON.stringify(existing));
        setSaved(true);
      } catch (e) {
        console.error('Failed to save score:', e);
      }
    }
  }, [saved, category, score, total, percentage, categoryName, lang, categoryId, difficulty, phone]);

  const getResultMessage = () => {
    if (percentage >= 90) return { icon: Trophy, text: t("results.exceptional"), subtitle: t("results.exceptionalSub"), color: "text-amber-500" };
    if (percentage >= 70) return { icon: Award, text: t("results.veryGood"), subtitle: t("results.veryGoodSub"), color: "text-emerald-500" };
    if (percentage >= 50) return { icon: Star, text: t("results.notBad"), subtitle: t("results.notBadSub"), color: "text-blue-500" };
    return { icon: Frown, text: t("results.keepGoing"), subtitle: t("results.keepGoingSub"), color: "text-muted-foreground" };
  };

  const result = getResultMessage();
  const ResultIcon = result.icon;

  if (!category) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <p className="text-muted-foreground mb-4">{t("results.resultsNotFound")}</p>
        <Button onClick={() => navigate("/")}>{t("notFound.home")}</Button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="text-center"
      >
        {/* Icon */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
          className="mb-6"
        >
          <div className={`w-20 h-20 mx-auto rounded-2xl bg-muted flex items-center justify-center ${result.color}`}>
            <ResultIcon className="w-10 h-10" />
          </div>
        </motion.div>

        {/* Result Text */}
        <h1 className="font-heading text-3xl sm:text-4xl font-bold mb-2">{result.text}</h1>
        <p className="text-muted-foreground mb-8">{result.subtitle}</p>

        {/* Score Card */}
        <div className="bg-card border border-border/50 rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
          <p className="text-sm text-muted-foreground mb-3">{categoryName}</p>

          {/* Score Circle */}
          <div className="relative w-36 h-36 mx-auto mb-5">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="50" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
              <motion.circle
                cx="60" cy="60" r="50"
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={314}
                initial={{ strokeDashoffset: 314 }}
                animate={{ strokeDashoffset: 314 - (314 * percentage / 100) }}
                transition={{ delay: 0.5, duration: 1.2, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="font-heading text-3xl font-bold"
              >
                {percentage}%
              </motion.span>
              <span className="text-xs text-muted-foreground">{score}/{total}</span>
            </div>
          </div>

          {/* Score breakdown */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <p className="font-heading text-lg font-bold text-emerald-600">{score}</p>
              <p className="text-[10px] text-emerald-600/70 uppercase tracking-wider">{t("results.correctAnswers")}</p>
            </div>
            <div className="p-3 rounded-xl bg-red-50 border border-red-100">
              <p className="font-heading text-lg font-bold text-red-500">{total - score}</p>
              <p className="text-[10px] text-red-500/70 uppercase tracking-wider">{t("results.wrongAnswers")}</p>
            </div>
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
              <p className="font-heading text-lg font-bold text-blue-600">{total}</p>
              <p className="text-[10px] text-blue-600/70 uppercase tracking-wider">{t("results.total")}</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            onClick={() => navigate(`/quiz/${categoryId}`)}
            variant="outline"
            size="lg"
            className="gap-2 rounded-xl"
          >
            <RotateCcw className="w-4 h-4" />
            {t("results.restart")}
          </Button>
          <Link to="/">
            <Button size="lg" className="gap-2 rounded-xl w-full">
              <Home className="w-4 h-4" />
              {t("results.otherCategories")}
            </Button>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

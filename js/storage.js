// localStorage 資料存取層
// 結構：
// progress: { [questionId]: { correctCount, wrongCount, lastResult, lastAt } }
// wrongBook: { [questionId]: true }   -- 目前仍答錯、尚未訂正成功的題目
// examHistory: [ { id, category, score(百分比), points(實際分數), total, correct, breakdown(各科答對), durationSec(花費秒數), finishedAt } ]  -- 新的在最前面

const Storage = (() => {
  const KEYS = {
    progress: 'mrt_progress',
    wrongBook: 'mrt_wrongbook',
    examHistory: 'mrt_exam_history',
  };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn('Storage read failed', key, e);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('Storage write failed', key, e);
    }
  }

  function getProgress() {
    return read(KEYS.progress, {});
  }

  function getWrongBook() {
    return read(KEYS.wrongBook, {});
  }

  function getExamHistory() {
    return read(KEYS.examHistory, []);
  }

  // 記錄一次作答結果，回傳目前該題的統計
  function recordAnswer(questionId, isCorrect) {
    const progress = getProgress();
    const entry = progress[questionId] || { correctCount: 0, wrongCount: 0 };
    if (isCorrect) {
      entry.correctCount += 1;
    } else {
      entry.wrongCount += 1;
    }
    entry.lastResult = isCorrect ? 'correct' : 'wrong';
    entry.lastAt = Date.now();
    progress[questionId] = entry;
    write(KEYS.progress, progress);

    const wrongBook = getWrongBook();
    if (isCorrect) {
      if (wrongBook[questionId]) {
        delete wrongBook[questionId];
        write(KEYS.wrongBook, wrongBook);
      }
    } else {
      wrongBook[questionId] = true;
      write(KEYS.wrongBook, wrongBook);
    }
    return entry;
  }

  function getWrongIds(categoryKey) {
    const wrongBook = getWrongBook();
    return Object.keys(wrongBook).filter(id => !categoryKey || id.startsWith(categoryKey + '-'));
  }

  function clearWrongId(questionId) {
    const wrongBook = getWrongBook();
    delete wrongBook[questionId];
    write(KEYS.wrongBook, wrongBook);
  }

  function addExamResult(result) {
    const history = getExamHistory();
    history.unshift(result);
    write(KEYS.examHistory, history.slice(0, 500)); // 排行榜要看歷史最高分，保留多一點
  }

  function getCategoryStats(categoryKey, allQuestionIds) {
    const progress = getProgress();
    let attempted = 0;
    let correct = 0;
    let wrong = 0;
    allQuestionIds.forEach(id => {
      const entry = progress[id];
      if (entry) {
        attempted += 1;
        if (entry.lastResult === 'correct') correct += 1;
        else wrong += 1;
      }
    });
    return { total: allQuestionIds.length, attempted, correct, wrong };
  }

  function resetAll() {
    write(KEYS.progress, {});
    write(KEYS.wrongBook, {});
    write(KEYS.examHistory, []);
  }

  return {
    getProgress,
    getWrongBook,
    getExamHistory,
    recordAnswer,
    getWrongIds,
    clearWrongId,
    addExamResult,
    getCategoryStats,
    resetAll,
  };
})();

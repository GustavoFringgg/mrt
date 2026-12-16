// 台中捷運控制工程師 考古題練習 - 主程式
// 無任何建置工具，純瀏覽器端 ES2017+ 語法

const App = {
  state: {
    config: null,
    questionsByCategory: {}, // key -> array
    questionsById: {},       // id -> question (附加 categoryKey)
    currentQuiz: null,       // 進行中的練習/考試狀態
    timerInterval: null,
  },

  async init() {
    try {
      const config = await fetchJSON('data/config.json');
      this.state.config = config;

      const results = await Promise.all(
        config.categories.map(cat => fetchJSON(cat.file))
      );

      results.forEach((data, i) => {
        const cat = config.categories[i];
        // disable: true 的題目保留在 JSON 但不顯示、不出題
        const active = data.questions.filter(q => !q.disable);
        this.state.questionsByCategory[cat.key] = active;
        active.forEach(q => {
          this.state.questionsById[q.id] = { ...q, categoryKey: cat.key };
        });
      });

      // 題庫刪除的題目若還留在錯題本，複習時會抓不到題目
      Storage.getWrongIds().forEach(id => {
        if (!this.state.questionsById[id]) Storage.clearWrongId(id);
      });

      Router.go('home');
    } catch (err) {
      document.getElementById('app').innerHTML =
        '<div class="empty-hint">題庫載入失敗，請確認是透過本機伺服器開啟（而非直接雙擊 index.html）。<br>' +
        '錯誤訊息：' + escapeHtml(String(err)) + '</div>';
      console.error(err);
    }
  },

  getCategory(key) {
    return this.state.config.categories.find(c => c.key === key);
  },

  clearTimer() {
    if (this.state.timerInterval) {
      clearInterval(this.state.timerInterval);
      this.state.timerInterval = null;
    }
  },
};

function fetchJSON(path) {
  return fetch(path, { cache: 'no-store' }).then(res => {
    if (!res.ok) throw new Error('無法載入 ' + path);
    return res.json();
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// 模擬考某一段的題庫：part.categories 有值時合併多個題庫（例如國文 + 背誦 + 字義）；
// part.kind 有值時，只取該 kind 的題目（例如英文單字 / 文法）
function examPartPool(part) {
  const keys = part.categories || [part.category];
  const pool = keys.flatMap(key => App.state.questionsByCategory[key]);
  return part.kind ? pool.filter(q => q.kind === part.kind) : pool;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

// answer 是數字為單選，是陣列（如 [1,2,3]）為複選；複選的 selected 也存成排序後的陣列
function isMultiAnswer(q) {
  return Array.isArray(q.answer);
}

function answerIndexes(q) {
  return isMultiAnswer(q) ? q.answer : [q.answer];
}

function isCorrectSelection(q, sel) {
  if (!isMultiAnswer(q)) return sel === q.answer;
  return Array.isArray(sel) && sel.length === q.answer.length && q.answer.every(i => sel.includes(i));
}

function formatAnswer(q, indexes) {
  return indexes.map(i => `${OPTION_LABELS[i]}. ${escapeHtml(q.options[i])}`).join('；');
}

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return m + ':' + s;
}

// ===================== 常見公式 =====================
// 新增公式：在陣列加一筆 { name, tex, note? }，tex 為 LaTeX

const FORMULAS = [
  {
    name: '排容原理',
    tex: String.raw`|A \cup B| = |A| + |B| - |A \cap B|`,
    note: '兩集合聯集的元素個數 = 各自個數相加，再扣掉重複算到的交集。',
  },
  {
    name: '等差數列',
    items: [
      { label: '第 n 項（一般項）：一個數', tex: String.raw`a_n = a_1 + (n-1) \times d` },
      { label: '前 N 項的和：一堆數加起來', tex: String.raw`S_N = \frac{N}{2} \times [2a_1 + (N-1)d]` },
    ],
    note: 'a₁ 為首項，d 為公差，n、N 都是「項數」。\n'
      + '問「第幾項是多少」用 aₙ；問「前幾項加起來」用 S_N。\n'
      + '例：1, 3, 5, 7, 9（a₁ = 1，d = 2）\n'
      + '・第 3 項 a₃ = 1 + (3−1)×2 = 5（只有這一項）\n'
      + '・前 3 項和 S₃ = ½×3×[2×1 + (3−1)×2] = 9（1 + 3 + 5）',
  },
  {
    name: '等比數列',
    items: [
      { label: '第 n 項（一般項）：一個數', tex: String.raw`a_n = a_1 \times r^{\,n-1}` },
      { label: '前 N 項的和（r ≠ 1）：一堆數加起來', tex: String.raw`S_N = \frac{a_1 \times (1 - r^N)}{1 - r}` },
    ],
    note: 'a₁ 為首項，r 為公比（後項 ÷ 前項），n、N 都是「項數」。\n'
      + '若 r = 1，每項都相同，和直接是 S_N = N × a₁。\n'
      + '例：2, 6, 18, 54（a₁ = 2，r = 3）\n'
      + '・第 4 項 a₄ = 2 × 3³ = 54（只有這一項）\n'
      + '・前 4 項和 S₄ = 2 × (1 − 3⁴) ÷ (1 − 3) = 2 × (−80) ÷ (−2) = −160 ÷ (−2) = 80',
  },
  {
    name: '直線方程式（斜截式）',
    tex: String.raw`y = m \times x + b`,
    note: 'm 為斜率，b 為 y 截距（x = 0 時的 y 值）。',
  },
  {
    name: '斜率',
    tex: String.raw`m = \frac{\Delta y}{\Delta x} = \frac{y_2 - y_1}{x_2 - x_1}`,
    note: '斜率 = y 的變化量 ÷ x 的變化量。',
  },
  {
    name: '除法原理',
    tex: String.raw`\text{被除式} = \text{除式} \times \text{商式} + \text{餘式}`,
    note: '整數與多項式的除法都適用；餘式的次數（或餘數）必須小於除式。',
  },
  {
    name: '畢氏定理（直角三角形）',
    tex: String.raw`a^2 + b^2 = c^2`,
    note: 'a、b 為直角邊，c 為斜邊（最長邊）。',
  },
  {
    name: '平均速率',
    tex: String.raw`\text{平均速率} = \frac{\text{總距離}}{\text{總時間}}`,
    note: '是「總距離 ÷ 總時間」，不是各段速率相加再除以段數。',
  },
  {
    name: '距離、速率、時間',
    tex: String.raw`\text{距離} = \text{速率} \times \text{時間}`,
    note: '移項後：速率 = 距離 ÷ 時間；時間 = 距離 ÷ 速率。',
  },
  {
    name: '扇形弧長',
    tex: String.raw`\text{弧長} = \frac{\text{圓心角}}{360^\circ} \times 2\pi \times \text{半徑}`,
    note: '圓錐展開成扇形時：扇形弧長 = 底圓周長。',
  },
  {
    name: '直線切割平面（最多塊數）',
    tex: String.raw`\text{最多塊數} = \frac{n^2 + n + 2}{2}`,
    note: 'n 條直線切割平面，最多可分成的區域數。n = 1, 2, 3, 4 → 2, 4, 7, 11。',
  },
  {
    name: '平面切割空間（最多塊數）',
    tex: String.raw`\text{最多塊數} = \frac{n^3 + 5n + 6}{6}`,
    note: 'n 個平面切割空間，最多可分成的區域數。n = 1, 2, 3, 4 → 2, 4, 8, 15。',
  },
];

function renderTex(tex) {
  if (window.katex) {
    return window.katex.renderToString(tex, { displayMode: true, throwOnError: false });
  }
  return `<code>${escapeHtml(tex)}</code>`; // KaTeX 沒載入（例如離線）時顯示原始 LaTeX
}

// ===================== Router =====================

const Router = {
  current: null,

  go(viewName, params) {
    App.clearTimer();
    this.current = viewName;
    const tpl = document.getElementById('view-' + viewName);
    const app = document.getElementById('app');
    app.innerHTML = '';
    app.appendChild(tpl.content.cloneNode(true));
    Views[viewName] && Views[viewName](params || {});
  },
};

document.getElementById('app').addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (Actions[action]) Actions[action](e, el);
});

// ===================== Views (render) =====================

const Views = {
  home() {
    this.refreshHomeStats();
    ExamRecords.render(document.querySelector('.exam-records'));
  },

  refreshHomeStats() {
    App.state.config.categories.forEach(cat => {
      const ids = App.state.questionsByCategory[cat.key].map(q => q.id);
      const stats = Storage.getCategoryStats(cat.key, ids);
      const el = document.querySelector(`[data-stat="${cat.key}"]`);
      if (!el) return;
      el.textContent = `共 ${stats.total} 題`;
    });
  },

  'practice-setup'(params) {
    const cat = App.getCategory(params.category);
    const root = document.querySelector('.view-setup');
    root.querySelector('.view-title').textContent = cat.name + ' - 練習模式';
    root.dataset.category = params.category;
    root.dataset.type = 'all';

    const scopeSel = document.querySelector('[data-field="scope"]');
    const countInput = document.querySelector('[data-field="count"]');
    const info = document.querySelector('.practice-info');
    const typeFilterEl = document.querySelector('.type-filter');

    const hasTypes = App.state.questionsByCategory[params.category].some(q => q.type);
    typeFilterEl.hidden = !hasTypes;

    const basePool = () => {
      let pool = App.state.questionsByCategory[params.category];
      if (root.dataset.type !== 'all') {
        pool = pool.filter(q => q.type === root.dataset.type);
      }
      return pool;
    };

    const available = () => scopeSel.value === 'wrongOnly'
      ? Storage.getWrongIds(params.category).filter(id => {
          if (root.dataset.type === 'all') return true;
          const q = App.state.questionsById[id];
          return q && q.type === root.dataset.type;
        }).length
      : basePool().length;

    const refreshInfo = () => {
      const n = available();
      if (n === 0) {
        info.textContent = '目前這個範圍沒有題目。';
      } else {
        const min = Math.min(5, n);
        info.textContent = `此範圍共 ${n} 題，可練習 ${min}～${n} 題（隨機抽題）。`;
      }
    };

    const onScopeChange = () => {
      const n = available();
      const min = n === 0 ? 0 : Math.min(5, n);
      countInput.min = min;
      countInput.max = n;
      countInput.value = Math.min(10, n) || min;
      refreshInfo();
    };

    if (hasTypes) {
      typeFilterEl.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
          typeFilterEl.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          root.dataset.type = chip.dataset.type;
          onScopeChange();
        });
      });
    }

    scopeSel.addEventListener('change', onScopeChange);
    countInput.addEventListener('input', refreshInfo);
    onScopeChange();
  },

  quiz() {
    QuizEngine.render();
  },

  'exam-setup'() {
    const modeSel = document.querySelector('[data-field="examMode"]');
    const info = document.querySelector('.exam-info');

    const update = () => {
      const examMode = App.state.config.examModes.find(m => m.key === modeSel.value);
      const parts = examMode.parts.map(p => {
        const name = p.label || App.getCategory(p.category).name;
        return `${name} ${Math.min(p.count, examPartPool(p).length)} 題`;
      }).join('，');
      const total = examMode.parts.reduce(
        (s, p) => s + Math.min(p.count, examPartPool(p).length), 0
      );
      info.textContent = `${parts}，共 ${total} 題，時間 ${examMode.minutes} 分鐘。`;
    };

    modeSel.addEventListener('change', update);
    update();
  },

  'exam-result'(params) {
    ResultView.render(params.result);
  },

  formulas() {
    const list = document.querySelector('.formula-list');
    list.innerHTML = FORMULAS.map(f => `
      <div class="stat-card formula-card">
        <h3>${escapeHtml(f.name)}</h3>
        ${(f.items || [{ tex: f.tex }]).map(it => `
          ${it.label ? `<div class="formula-label">${escapeHtml(it.label)}</div>` : ''}
          <div class="formula-tex">${renderTex(it.tex)}</div>`).join('')}
        ${f.note ? `<div class="formula-note">${escapeHtml(f.note)}</div>` : ''}
      </div>`).join('');
  },

  'wrong-book'() {
    WrongBook.render('all');
  },

  stats() {
    StatsView.render();
  },
};

// ===================== Actions (事件) =====================

const Actions = {
  goHome() { Router.go('home'); },

  goPracticeSetup(e, el) {
    Router.go('practice-setup', { category: el.dataset.category });
  },

  goExamSetup() { Router.go('exam-setup'); },
  goWrongBook() { Router.go('wrong-book'); },
  goStats() { Router.go('stats'); },
  goFormulas() { Router.go('formulas'); },

  startPractice() {
    const setupEl = document.querySelector('.view-setup');
    const categoryKey = setupEl.dataset.category;
    const typeFilter = setupEl.dataset.type || 'all';
    const scope = document.querySelector('[data-field="scope"]').value;
    const countInput = document.querySelector('[data-field="count"]');

    let pool = App.state.questionsByCategory[categoryKey].slice();
    if (scope === 'wrongOnly') {
      const wrongIds = new Set(Storage.getWrongIds(categoryKey));
      pool = pool.filter(q => wrongIds.has(q.id));
    }
    if (typeFilter !== 'all') {
      pool = pool.filter(q => q.type === typeFilter);
    }
    if (pool.length === 0) {
      alert('目前這個範圍沒有題目可以練習。');
      return;
    }

    const min = Math.min(5, pool.length);
    const requested = Number(countInput.value) || min;
    const count = Math.max(min, Math.min(requested, pool.length));

    QuizEngine.start({
      mode: 'practice',
      categoryKey,
      questions: shuffle(pool).slice(0, count),
    });
    Router.go('quiz');
  },

  startExam() {
    const mode = document.querySelector('[data-field="examMode"]').value;
    const examMode = App.state.config.examModes.find(m => m.key === mode);

    let questions = [];
    let sections = examMode.parts.length > 1 ? [] : null;
    let offset = 0;
    examMode.parts.forEach(part => {
      const pool = examPartPool(part);
      const count = Math.min(part.count, pool.length);
      const slice = shuffle(pool).slice(0, count);
      questions = questions.concat(slice);
      if (sections) {
        sections.push({ start: offset, end: offset + slice.length - 1, label: part.label || App.getCategory(part.category).name });
      }
      offset += slice.length;
    });

    QuizEngine.start({
      mode: 'exam',
      categoryKey: mode,
      questions,
      timeLeft: examMode.minutes * 60,
      sections,
    });
    Router.go('quiz');
  },

  selectOption(e, el) {
    QuizEngine.selectOption(Number(el.dataset.index));
  },

  confirmAnswer() {
    QuizEngine.confirmAnswer();
  },

  nextQuestion() {
    QuizEngine.next();
  },

  quitQuiz() {
    if (confirm('確定要結束作答嗎？目前進度不會儲存為考試成績。')) {
      App.clearTimer();
      Router.go('home');
    }
  },

  wrongbookFilter(e, el) {
    document.querySelectorAll('.wrongbook-filter .chip').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    WrongBook.render(el.dataset.filter);
  },

  reviewWrong() {
    WrongBook.startReview();
  },

  resetStats() {
    if (confirm('將清除所有作答紀錄、錯題本與模擬考成績，確定要重設嗎？')) {
      Storage.resetAll();
      StatsView.render();
    }
  },
};

// ===================== Quiz Engine (練習 / 考試共用) =====================

const QuizEngine = {
  start({ mode, categoryKey, questions, timeLeft, sections }) {
    App.state.currentQuiz = {
      mode,
      categoryKey,
      questions,
      index: 0,
      selected: new Array(questions.length).fill(null),
      answered: new Array(questions.length).fill(false),
      timeLeft: timeLeft || null,
      timeLimit: timeLeft || null,   // 考試總時間（秒），用來限制「花費時間」不超過上限
      startedAt: Date.now(),
      sections: sections || null,
    };
  },

  progressLabel(quiz) {
    let text = `第 ${quiz.index + 1} / 共 ${quiz.questions.length} 題`;
    if (quiz.sections) {
      const sec = quiz.sections.find(s => quiz.index >= s.start && quiz.index <= s.end);
      if (sec) text += `・${sec.label}`;
    }
    return text;
  },

  render() {
    const quiz = App.state.currentQuiz;
    const q = quiz.questions[quiz.index];
    const root = document.querySelector('.view-quiz');

    root.querySelector('.quiz-progress').textContent = this.progressLabel(quiz);

    const timerEl = root.querySelector('.quiz-timer');
    if (quiz.mode === 'exam' && quiz.timeLeft !== null) {
      timerEl.hidden = false;
      this.updateTimerDisplay();
      App.clearTimer();
      App.state.timerInterval = setInterval(() => this.tick(), 1000);
    } else {
      timerEl.hidden = true;
    }

    const imageHtml = q.image ? `<img class="question-image" src="${escapeHtml(q.image)}" alt="題目附圖">` : '';
    const multiHint = isMultiAnswer(q)
      ? '<div class="quiz-multi-hint">複選題：請選出所有正確的選項</div>'
      : '';
    root.querySelector('.quiz-question').innerHTML =
      `${imageHtml}${multiHint}<div class="quiz-question-text">${escapeHtml(q.question)}</div>`;

    const optionsEl = root.querySelector('.quiz-options');
    optionsEl.innerHTML = '';
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-option';
      btn.dataset.action = 'selectOption';
      btn.dataset.index = i;
      btn.innerHTML = `<span class="opt-label">${OPTION_LABELS[i]}</span><span>${escapeHtml(opt)}</span>`;
      optionsEl.appendChild(btn);
    });

    root.querySelector('[data-action="confirmAnswer"]').hidden = true;

    const feedbackEl = root.querySelector('.quiz-feedback');
    feedbackEl.hidden = true;
    feedbackEl.textContent = '';

    const nextBtn = root.querySelector('[data-action="nextQuestion"]');
    nextBtn.hidden = true;
    nextBtn.textContent = quiz.index === quiz.questions.length - 1
      ? (quiz.mode === 'exam' ? '交卷' : '完成')
      : '下一題';

    if (quiz.answered[quiz.index]) {
      this.showAnsweredState();
    }
  },

  selectOption(index) {
    const quiz = App.state.currentQuiz;
    const q = quiz.questions[quiz.index];

    if (quiz.mode === 'practice' && quiz.answered[quiz.index]) return;

    if (isMultiAnswer(q)) {
      const current = quiz.selected[quiz.index] || [];
      const picked = current.includes(index)
        ? current.filter(i => i !== index)
        : current.concat(index).sort((a, b) => a - b);
      quiz.selected[quiz.index] = picked.length ? picked : null;
      document.querySelectorAll('.quiz-option').forEach((el, i) => {
        el.classList.toggle('selected', picked.includes(i));
      });
      const btnAction = quiz.mode === 'practice' ? 'confirmAnswer' : 'nextQuestion';
      document.querySelector(`[data-action="${btnAction}"]`).hidden = picked.length === 0;
      return;
    }

    quiz.selected[quiz.index] = index;

    if (quiz.mode === 'practice') {
      quiz.answered[quiz.index] = true;
      const isCorrect = isCorrectSelection(q, index);
      Storage.recordAnswer(q.id, isCorrect);
      this.showAnsweredState();
    } else {
      // 考試模式：可改選，不立刻顯示對錯
      document.querySelectorAll('.quiz-option').forEach((el, i) => {
        el.classList.toggle('selected', i === index);
      });
      document.querySelector('[data-action="nextQuestion"]').hidden = false;
    }
  },

  confirmAnswer() {
    const quiz = App.state.currentQuiz;
    const q = quiz.questions[quiz.index];
    const sel = quiz.selected[quiz.index];
    if (quiz.answered[quiz.index] || sel === null) return;
    quiz.answered[quiz.index] = true;
    Storage.recordAnswer(q.id, isCorrectSelection(q, sel));
    this.showAnsweredState();
  },

  showAnsweredState() {
    const quiz = App.state.currentQuiz;
    const q = quiz.questions[quiz.index];
    const selected = quiz.selected[quiz.index];
    const root = document.querySelector('.view-quiz');
    const correctList = answerIndexes(q);
    const selectedList = selected === null ? [] : (isMultiAnswer(q) ? selected : [selected]);

    root.querySelectorAll('.quiz-option').forEach((el, i) => {
      el.disabled = true;
      el.classList.remove('selected');
      if (correctList.includes(i)) el.classList.add('correct');
      else if (selectedList.includes(i)) el.classList.add('incorrect');
    });
    root.querySelector('[data-action="confirmAnswer"]').hidden = true;

    const feedbackEl = root.querySelector('.quiz-feedback');
    feedbackEl.hidden = false;
    const isCorrect = isCorrectSelection(q, selected);
    const answerLine = isMultiAnswer(q)
      ? `<br>正確答案：${correctList.map(i => OPTION_LABELS[i]).join('、')}`
      : '';
    feedbackEl.innerHTML =
      `<strong style="color:${isCorrect ? 'var(--success)' : 'var(--danger)'}">${isCorrect ? '✓ 答對了' : '✗ 答錯了'}</strong>` +
      answerLine +
      (q.explanation ? `<br>${escapeHtml(q.explanation)}` : '');

    root.querySelector('[data-action="nextQuestion"]').hidden = false;
  },

  tick() {
    const quiz = App.state.currentQuiz;
    quiz.timeLeft -= 1;
    this.updateTimerDisplay();
    if (quiz.timeLeft <= 0) {
      App.clearTimer();
      this.finish(true);
    }
  },

  updateTimerDisplay() {
    const quiz = App.state.currentQuiz;
    const el = document.querySelector('.quiz-timer');
    if (!el) return;
    el.textContent = formatTime(Math.max(0, quiz.timeLeft));
    el.classList.toggle('warning', quiz.timeLeft <= 60);
  },

  next() {
    const quiz = App.state.currentQuiz;
    if (quiz.mode === 'exam' && quiz.selected[quiz.index] === null) {
      if (!confirm('這一題尚未作答，確定要跳過嗎？')) return;
    }
    if (quiz.index < quiz.questions.length - 1) {
      quiz.index += 1;
      this.render();
    } else {
      this.finish(false);
    }
  },

  finish(timeUp) {
    App.clearTimer();
    const quiz = App.state.currentQuiz;
    const isExam = quiz.mode === 'exam';

    let correct = 0;
    const breakdown = {};
    const list = quiz.questions.map((q, i) => {
      const sel = quiz.selected[i];
      const isCorrect = isCorrectSelection(q, sel);
      if (isCorrect) correct += 1;
      if (isExam) Storage.recordAnswer(q.id, isCorrect);

      const catKey = (App.state.questionsById[q.id] && App.state.questionsById[q.id].categoryKey) || quiz.categoryKey;
      breakdown[catKey] = breakdown[catKey] || { correct: 0, total: 0 };
      breakdown[catKey].total += 1;
      if (isCorrect) breakdown[catKey].correct += 1;

      return { question: q, selected: sel, isCorrect };
    });

    const result = {
      id: (isExam ? 'exam-' : 'practice-') + Date.now(),
      categoryKey: quiz.categoryKey,
      total: quiz.questions.length,
      correct,
      breakdown,
      list,
      timeUp,
      finishedAt: Date.now(),
    };

    if (isExam) {
      Storage.addExamResult({
        id: result.id,
        category: quiz.categoryKey,
        score: Math.round((correct / quiz.questions.length) * 100),
        points: correct * POINTS_PER_QUESTION,
        breakdown,
        total: result.total,
        correct,
        durationSec: Math.min(
          Math.round((result.finishedAt - quiz.startedAt) / 1000),
          quiz.timeLimit || Infinity
        ),
        finishedAt: result.finishedAt,
      });
    }

    Router.go('exam-result', { result });
  },
};

// ===================== Result View =====================

const POINTS_PER_QUESTION = 2;

const ResultView = {
  render(result) {
    const root = document.querySelector('.view-result');
    root.querySelector('.view-title').textContent =
      result.id.startsWith('exam') ? '模擬考結果' : '練習結果';

    const isExam = result.id.startsWith('exam');
    const pct = Math.round((result.correct / result.total) * 100);
    // 模擬考：一題 2 分，直接顯示實際分數；練習模式維持百分比
    const scoreText = isExam ? `${result.correct * POINTS_PER_QUESTION} 分` : `${pct}%`;
    root.querySelector('.result-score').textContent = `${result.correct} / ${result.total}（${scoreText}）`;

    const breakdownEl = root.querySelector('.result-breakdown');
    breakdownEl.innerHTML = '';
    Object.entries(result.breakdown).forEach(([key, v]) => {
      const cat = App.getCategory(key) || { name: '混合' };
      const div = document.createElement('div');
      div.className = 'b-item';
      div.innerHTML = `<b>${v.correct}/${v.total}</b>${escapeHtml(cat.name)}`;
      breakdownEl.appendChild(div);
    });

    const renderItem = (item, isCorrect) => {
      const q = item.question;
      const selText = item.selected === null
        ? '未作答'
        : formatAnswer(q, isMultiAnswer(q) ? item.selected : [item.selected]);
      const correctText = formatAnswer(q, answerIndexes(q));
      return `
        <div class="review-item ${isCorrect ? 'right' : 'wrong'}">
          ${item.question.image ? `<img class="question-image" src="${escapeHtml(item.question.image)}" alt="題目附圖">` : ''}
          <div class="review-q">${escapeHtml(item.question.question)}</div>
          <div class="review-meta">你的答案：${selText}</div>
          ${!isCorrect ? `<div class="review-meta">正確答案：${correctText}</div>` : ''}
          ${item.question.explanation ? `<div class="review-explain">${escapeHtml(item.question.explanation)}</div>` : ''}
        </div>`;
    };

    const wrongItems = result.list.filter(i => !i.isCorrect);
    const correctItems = result.list.filter(i => i.isCorrect);

    let html = '';
    if (wrongItems.length) {
      html += `<h3 class="review-heading wrong-heading">✗ 答錯的題目（${wrongItems.length}）</h3>`;
      html += wrongItems.map(i => renderItem(i, false)).join('');
    }
    if (correctItems.length) {
      html += `<h3 class="review-heading right-heading">✓ 答對的題目（${correctItems.length}）</h3>`;
      html += correctItems.map(i => renderItem(i, true)).join('');
    }
    root.querySelector('.result-list').innerHTML = html;
  },
};

// ===================== Wrong Book =====================

const WrongBook = {
  currentFilter: 'all',

  render(filter) {
    this.currentFilter = filter;
    const key = filter === 'all' ? null : filter;
    const ids = Storage.getWrongIds(key);
    const listEl = document.querySelector('.wrongbook-list');
    listEl.innerHTML = '';
    // 複習按鈕是插在 filterBar 外面（兄弟節點），每次重畫先移除舊的，避免重複堆疊
    document.querySelectorAll('.btn-review').forEach(el => el.remove());

    if (ids.length === 0) {
      listEl.innerHTML = '<div class="empty-hint">目前沒有錯題，繼續保持！</div>';
      return;
    }

    ids.forEach(id => {
      const q = App.state.questionsById[id];
      if (!q) return;
      const cat = App.getCategory(q.categoryKey);
      const div = document.createElement('div');
      div.className = 'wrongbook-item';
      div.innerHTML = `
        ${q.image ? `<img class="question-image" src="${escapeHtml(q.image)}" alt="題目附圖">` : ''}
        <div class="wb-q">${escapeHtml(q.question)}</div>
        <div class="wb-meta"><span>${escapeHtml(cat.name)}</span><span>正解：${answerIndexes(q).map(i => OPTION_LABELS[i]).join('、')}</span></div>
        <div class="quiz-feedback wb-detail">${q.explanation ? escapeHtml(q.explanation) : '（無解析）'}</div>
      `;
      listEl.appendChild(div);
    });

    const filterBar = document.querySelector('.wrongbook-filter');
    const btn = document.createElement('button');
    btn.className = 'btn-primary btn-review';
    btn.dataset.action = 'reviewWrong';
    btn.textContent = '開始複習這些錯題';
    btn.style.marginLeft = 'auto';
    filterBar.after(btn);
  },

  startReview() {
    const key = this.currentFilter === 'all' ? null : this.currentFilter;
    const ids = Storage.getWrongIds(key);
    if (ids.length === 0) return;
    const questions = shuffle(ids.map(id => App.state.questionsById[id]));
    QuizEngine.start({ mode: 'practice', categoryKey: key || 'mixed', questions });
    Router.go('quiz');
  },
};

// ===================== Exam Records (首頁：排行榜) =====================

const ExamRecords = {
  render(container) {
    container.innerHTML = '';
    const history = Storage.getExamHistory();
    const pointsOf = h => (h.points != null ? h.points : h.correct * POINTS_PER_QUESTION);

    // 排行榜：只比較綜合模擬考（題數、配分一致才有可比性）
    // 分數高到低；同分則用時短的在前；再同則新的在前
    const ranked = history
      .filter(h => h.category === 'full')
      .sort((a, b) =>
        pointsOf(b) - pointsOf(a) ||
        (a.durationSec ?? Infinity) - (b.durationSec ?? Infinity) ||
        b.finishedAt - a.finishedAt)
      .slice(0, 10);
    if (!ranked.length) return;

    const items = ranked.map((h, i) => {
      const time = h.durationSec != null ? `⏱ ${formatTime(h.durationSec)}` : '';
      const subjects = App.state.config.categories
        .filter(cat => h.breakdown && h.breakdown[cat.key])
        .map(cat => {
          const v = h.breakdown[cat.key];
          const pct = v.total ? Math.round((v.correct / v.total) * 100) : 0;
          return `<span class="rank-chip"><b>${escapeHtml(cat.name)}</b> ${v.correct}/${v.total}（${pct}%）</span>`;
        }).join('');
      return `
        <div class="rank-item">
          <div class="rank-head">
            <span class="rank-no">#${i + 1}</span>
            <span class="rank-score">${pointsOf(h)} 分</span>
            <span class="rank-time">${time}</span>
          </div>
          ${subjects ? `<div class="rank-subjects">${subjects}</div>` : ''}
        </div>`;
    }).join('');

    const card = document.createElement('div');
    card.className = 'stat-card';
    card.innerHTML = `<h3>🏆 模擬考排行榜 Top 10</h3>${items}`;
    container.appendChild(card);
  },
};

// ===================== Stats View =====================

const StatsView = {
  render() {
    const container = document.querySelector('.stats-cards');
    container.innerHTML = '';

    App.state.config.categories.forEach(cat => {
      const ids = App.state.questionsByCategory[cat.key].map(q => q.id);
      const s = Storage.getCategoryStats(cat.key, ids);
      const acc = s.attempted ? Math.round((s.correct / s.attempted) * 100) : 0;
      const card = document.createElement('div');
      card.className = 'stat-card';
      card.innerHTML = `
        <h3>${escapeHtml(cat.name)}</h3>
        <div class="stat-bar"><span style="width:${acc}%"></span></div>
        <div class="stat-row"><span>正確率 ${acc}%</span><span>已作答 ${s.attempted}/${s.total}</span></div>
      `;
      container.appendChild(card);
    });
  },
};

// ===================== Start =====================

App.init();

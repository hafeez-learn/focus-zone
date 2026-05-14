const { formatTime, calculateStreak, WORK_DURATION, SHORT_BREAK, LONG_BREAK } = require('./timer-utils.js');

const { describe, it, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert');

// Mock localStorage for Node.js environment
const localStorageMock = {
  store: {},
  getItem(key) { return this.store[key] || null; },
  setItem(key, value) { this.store[key] = value; },
  removeItem(key) { delete this.store[key]; },
  clear() { this.store = {}; }
};

global.localStorage = localStorageMock;

describe('Timer Utils', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('formatTime', () => {
    it('formats 0 seconds', () => {
      assert.strictEqual(formatTime(0), '0:00');
    });

    it('formats seconds only', () => {
      assert.strictEqual(formatTime(45), '0:45');
    });

    it('formats exact minute', () => {
      assert.strictEqual(formatTime(60), '1:00');
    });

    it('formats minutes and seconds', () => {
      assert.strictEqual(formatTime(125), '2:05');
    });

    it('formats 25 minutes (Pomodoro work)', () => {
      assert.strictEqual(formatTime(25 * 60), '25:00');
    });

    it('formats 5 minutes (short break)', () => {
      assert.strictEqual(formatTime(5 * 60), '5:00');
    });

    it('formats 15 minutes (long break)', () => {
      assert.strictEqual(formatTime(15 * 60), '15:00');
    });

    it('formats 99 minutes 59 seconds', () => {
      assert.strictEqual(formatTime(99 * 60 + 59), '99:59');
    });
  });

  describe('calculateStreak', () => {
    it('returns 0 when no stats exist', () => {
      assert.strictEqual(calculateStreak({}), 0);
    });

    it('returns 0 when lastDate is empty', () => {
      assert.strictEqual(calculateStreak({ lastDate: '' }), 0);
    });

    it('returns streak when last session was today', () => {
      const today = new Date().toDateString();
      assert.strictEqual(calculateStreak({ lastDate: today, streak: 5 }), 5);
    });

    it('returns streak when last session was yesterday', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      assert.strictEqual(calculateStreak({ lastDate: yesterday.toDateString(), streak: 3 }), 3);
    });

    it('returns 0 when last session was 2+ days ago', () => {
      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
      assert.strictEqual(calculateStreak({ lastDate: twoDaysAgo.toDateString(), streak: 10 }), 0);
    });

    it('returns 0 when last session was last week', () => {
      const lastWeek = new Date();
      lastWeek.setDate(lastWeek.getDate() - 7);
      assert.strictEqual(calculateStreak({ lastDate: lastWeek.toDateString(), streak: 5 }), 0);
    });
  });

  describe('getDuration', () => {
    it('returns WORK_DURATION for work mode', () => {
      const { getDuration } = require('./timer-utils.js');
      assert.strictEqual(getDuration('work'), WORK_DURATION);
    });

    it('returns SHORT_BREAK for shortBreak mode', () => {
      const { getDuration } = require('./timer-utils.js');
      assert.strictEqual(getDuration('shortBreak'), SHORT_BREAK);
    });

    it('returns LONG_BREAK for longBreak mode', () => {
      const { getDuration } = require('./timer-utils.js');
      assert.strictEqual(getDuration('longBreak'), LONG_BREAK);
    });

    it('defaults to WORK_DURATION for unknown mode', () => {
      const { getDuration } = require('./timer-utils.js');
      assert.strictEqual(getDuration('unknown'), WORK_DURATION);
    });
  });
});

describe('Session Storage', () => {
  const HISTORY_KEY = 'focuszone_history_v1';
  const STATS_KEY = 'focuszone_stats_v1';

  beforeEach(() => {
    localStorage.clear();
  });

  it('saves session to history', () => {
    const { saveSession } = require('./timer-utils.js');
    const task = 'Test task';
    
    saveSession(task);
    
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY));
    assert.strictEqual(history.length, 1);
    assert.strictEqual(history[0].task, task);
    assert.strictEqual(history[0].completed, true);
    assert.strictEqual(history[0].duration, WORK_DURATION);
  });

  it('limits history to 100 entries', () => {
    const { saveSession, clearStorage } = require('./timer-utils.js');
    clearStorage();
    
    // Create 105 sessions
    for (let i = 0; i < 105; i++) {
      saveSession(`Task ${i}`);
    }
    
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY));
    assert.strictEqual(history.length, 100);
  });

  it('increments today sessions on same day', () => {
    const { saveSession, setStats } = require('./timer-utils.js');
    const today = new Date().toDateString();
    
    setStats({
      lastDate: today,
      todaySessions: 0,
      streak: 1,
      totalSessions: 0,
      totalFocusTime: 0
    });
    
    saveSession('Task 1');
    saveSession('Task 2');
    
    const stats = JSON.parse(localStorage.getItem(STATS_KEY));
    assert.strictEqual(stats.todaySessions, 2);
  });

  it('resets today sessions on new day', () => {
    const { saveSession, setStats } = require('./timer-utils.js');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    setStats({
      lastDate: yesterday.toDateString(),
      todaySessions: 5,
      streak: 3,
      totalSessions: 10,
      totalFocusTime: 15000
    });
    
    saveSession('New task');
    
    const stats = JSON.parse(localStorage.getItem(STATS_KEY));
    assert.strictEqual(stats.todaySessions, 1);
    assert.strictEqual(stats.lastDate, new Date().toDateString());
  });

  it('increments streak for consecutive days', () => {
    const { saveSession, setStats } = require('./timer-utils.js');
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    setStats({
      lastDate: yesterday.toDateString(),
      streak: 5,
      todaySessions: 1
    });
    
    saveSession('Task');
    
    const stats = JSON.parse(localStorage.getItem(STATS_KEY));
    assert.strictEqual(stats.streak, 6);
  });

  it('resets streak when gap in days', () => {
    const { saveSession, setStats } = require('./timer-utils.js');
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    
    setStats({
      lastDate: twoDaysAgo.toDateString(),
      streak: 10,
      todaySessions: 0
    });
    
    saveSession('Task');
    
    const stats = JSON.parse(localStorage.getItem(STATS_KEY));
    assert.strictEqual(stats.streak, 1);
  });

  it('accumulates total focus time', () => {
    const { saveSession, setStats } = require('./timer-utils.js');
    
    setStats({ totalFocusTime: 3600 });
    saveSession('Task');
    
    const stats = JSON.parse(localStorage.getItem(STATS_KEY));
    assert.strictEqual(stats.totalFocusTime, 3600 + WORK_DURATION);
  });

  it('accumulates total sessions', () => {
    const { saveSession, setStats } = require('./timer-utils.js');
    
    setStats({ totalSessions: 20 });
    saveSession('Task');
    
    const stats = JSON.parse(localStorage.getItem(STATS_KEY));
    assert.strictEqual(stats.totalSessions, 21);
  });
});

describe('Progress Ring Calculation', () => {
  it('calculates circumference correctly for radius 140', () => {
    const radius = 140;
    const circumference = 2 * Math.PI * radius;
    assert.strictEqual(Math.round(circumference * 100) / 100, 879.65);
  });

  it('calculates progress 0% at start', () => {
    const CIRCUMFERENCE = 2 * Math.PI * 140;
    const timeLeft = 25 * 60;
    const totalTime = 25 * 60;
    const progress = 1 - (timeLeft / totalTime);
    const offset = CIRCUMFERENCE * (1 - progress);
    assert.strictEqual(Math.round(offset), Math.round(CIRCUMFERENCE));
  });

  it('calculates progress 50% at half', () => {
    const CIRCUMFERENCE = 2 * Math.PI * 140;
    const timeLeft = (25 * 60) / 2;
    const totalTime = 25 * 60;
    const progress = 1 - (timeLeft / totalTime);
    const offset = CIRCUMFERENCE * (1 - progress);
    assert.strictEqual(Math.round(offset), Math.round(CIRCUMFERENCE / 2));
  });

  it('calculates progress 100% at end', () => {
    const CIRCUMFERENCE = 2 * Math.PI * 140;
    const timeLeft = 0;
    const totalTime = 25 * 60;
    const progress = 1 - (timeLeft / totalTime);
    const offset = CIRCUMFERENCE * (1 - progress);
    assert.strictEqual(Math.round(offset), 0);
  });
});
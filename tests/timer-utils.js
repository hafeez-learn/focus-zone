// Timer utilities - shared between browser and Node.js test environment

const WORK_DURATION = 25 * 60;
const SHORT_BREAK = 5 * 60;
const LONG_BREAK = 15 * 60;
const HISTORY_KEY = 'focuszone_history_v1';
const STATS_KEY = 'focuszone_stats_v1';

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getDuration(mode) {
  switch (mode) {
    case 'work': return WORK_DURATION;
    case 'shortBreak': return SHORT_BREAK;
    case 'longBreak': return LONG_BREAK;
    default: return WORK_DURATION;
  }
}

function calculateStreak(stats) {
  if (!stats || !stats.lastDate) return 0;
  
  const today = new Date().toDateString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  
  if (stats.lastDate === today || stats.lastDate === yesterday.toDateString()) {
    return stats.streak || 0;
  }
  return 0;
}

function saveSession(task) {
  const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  history.unshift({
    date: new Date().toISOString(),
    task: task || 'Focus Session',
    duration: WORK_DURATION,
    completed: true,
    type: 'work'
  });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 100)));

  const today = new Date().toDateString();
  const stats = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');

  if (stats.lastDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (stats.lastDate === yesterday.toDateString()) {
      stats.streak = (stats.streak || 0) + 1;
    } else {
      stats.streak = 1;
    }
    stats.lastDate = today;
    stats.todaySessions = 0;
  }

  stats.todaySessions = (stats.todaySessions || 0) + 1;
  stats.totalSessions = (stats.totalSessions || 0) + 1;
  stats.totalFocusTime = (stats.totalFocusTime || 0) + WORK_DURATION;

  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

function incrementStats() {
  const today = new Date().toDateString();
  const stats = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');

  if (stats.lastDate !== today) {
    stats.todaySessions = 0;
    stats.lastDate = today;
  }
  stats.todaySessions = (stats.todaySessions || 0) + 1;
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

function setStats(data) {
  const current = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
  localStorage.setItem(STATS_KEY, JSON.stringify({ ...current, ...data }));
}

function clearStorage() {
  localStorage.removeItem(HISTORY_KEY);
  localStorage.removeItem(STATS_KEY);
}

module.exports = {
  formatTime,
  getDuration,
  calculateStreak,
  saveSession,
  incrementStats,
  setStats,
  clearStorage,
  WORK_DURATION,
  SHORT_BREAK,
  LONG_BREAK
};
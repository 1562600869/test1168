const MORSE_CODE = {
  'A': '.-', 'B': '-...', 'C': '-.-.', 'D': '-..', 'E': '.', 'F': '..-.',
  'G': '--.', 'H': '....', 'I': '..', 'J': '.---', 'K': '-.-', 'L': '.-..',
  'M': '--', 'N': '-.', 'O': '---', 'P': '.--.', 'Q': '--.-', 'R': '.-.',
  'S': '...', 'T': '-', 'U': '..-', 'V': '...-', 'W': '.--', 'X': '-..-',
  'Y': '-.--', 'Z': '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.'
};

const ALL_CHARS = [
  'A', 'B', 'C', 'D', 'E', 'F',
  'G', 'H', 'I', 'J', 'K', 'L',
  'M', 'N', 'O', 'P', 'Q', 'R',
  'S', 'T', 'U', 'V', 'W', 'X',
  'Y', 'Z', '0', '1', '2', '3',
  '4', '5', '6', '7', '8', '9'
];

let audioContext = null;
let currentChar = '';
let stats = {};
let currentSession = { correct: 0, total: 0 };

const charDisplay = document.getElementById('currentChar');
const morseInput = document.getElementById('morseInput');
const feedback = document.getElementById('feedback');
const playAudioBtn = document.getElementById('playAudioBtn');
const accuracyDisplay = document.getElementById('accuracy');
const totalPracticeDisplay = document.getElementById('totalPractice');
const weakestList = document.getElementById('weakestList');
const heatmapCanvas = document.getElementById('heatmapCanvas');
const referenceTable = document.getElementById('referenceTable');

function init() {
  loadStats();
  initReferenceTable();
  nextChar();
  drawHeatmap();
  updateStats();

  morseInput.addEventListener('keypress', handleKeypress);
  playAudioBtn.addEventListener('click', playCurrentMorse);
  heatmapCanvas.addEventListener('click', handleHeatmapClick);
}

function loadStats() {
  const saved = localStorage.getItem('morseStats');
  if (saved) {
    const data = JSON.parse(saved);
    stats = data.stats || {};
  }
  ALL_CHARS.forEach(char => {
    if (!stats[char]) {
      stats[char] = { correct: 0, total: 0 };
    }
  });
}

function saveStats() {
  localStorage.setItem('morseStats', JSON.stringify({ stats }));
}

function initReferenceTable() {
  referenceTable.innerHTML = ALL_CHARS.map(char => `
    <div class="reference-item">
      <div class="char">${char}</div>
      <div class="code">${MORSE_CODE[char]}</div>
    </div>
  `).join('');
}

function nextChar() {
  currentChar = ALL_CHARS[Math.floor(Math.random() * ALL_CHARS.length)];
  charDisplay.textContent = currentChar;
  morseInput.value = '';
  feedback.textContent = '';
  feedback.className = 'feedback';
  morseInput.focus();
}

function handleKeypress(e) {
  if (e.key === 'Enter') {
    checkAnswer();
  }
}

function checkAnswer() {
  const userInput = morseInput.value.trim().replace(/\s+/g, '');
  const correctAnswer = MORSE_CODE[currentChar];

  stats[currentChar].total++;
  currentSession.total++;

  if (userInput === correctAnswer) {
    stats[currentChar].correct++;
    currentSession.correct++;
    feedback.textContent = '✓ 正确！';
    feedback.className = 'feedback correct';
  } else {
    feedback.textContent = `✗ 错误！正确答案: ${correctAnswer}`;
    feedback.className = 'feedback incorrect';
  }

  saveStats();
  updateStats();
  drawHeatmap();

  setTimeout(nextChar, 1500);
}

function initAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  } else if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
}

function playTone(duration) {
  return new Promise(resolve => {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 600;
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + duration);

    setTimeout(resolve, duration * 1000 + 50);
  });
}

async function playCurrentMorse() {
  initAudio();
  
  const code = MORSE_CODE[currentChar];
  const dotDuration = 0.08;
  const dashDuration = 0.24;
  const symbolGap = 0.08;

  playAudioBtn.disabled = true;

  for (let i = 0; i < code.length; i++) {
    const symbol = code[i];
    if (symbol === '.') {
      await playTone(dotDuration);
    } else if (symbol === '-') {
      await playTone(dashDuration);
    }
    if (i < code.length - 1) {
      await new Promise(resolve => setTimeout(resolve, symbolGap * 1000));
    }
  }

  playAudioBtn.disabled = false;
}

function getColorForAccuracy(accuracy) {
  if (accuracy === null) {
    return '#4a5568';
  }
  
  if (accuracy === 0) {
    return '#dc2626';
  } else if (accuracy < 0.5) {
    const r = Math.round(220 + (131 - 220) * (accuracy * 2));
    const g = Math.round(38 + (180 - 38) * (accuracy * 2));
    const b = Math.round(38 + (99 - 38) * (accuracy * 2));
    return `rgb(${r}, ${g}, ${b})`;
  } else {
    const r = Math.round(131 * (1 - (accuracy - 0.5) * 2));
    const g = Math.round(180 + (200 - 180) * (accuracy - 0.5) * 2);
    const b = Math.round(99 * (1 - (accuracy - 0.5) * 2));
    return `rgb(${r}, ${g}, ${b})`;
  }
}

function handleHeatmapClick(e) {
  const rect = heatmapCanvas.getBoundingClientRect();
  const scaleX = heatmapCanvas.width / rect.width;
  const scaleY = heatmapCanvas.height / rect.height;
  const x = (e.clientX - rect.left) * scaleX;
  const y = (e.clientY - rect.top) * scaleY;
  
  const cellWidth = 70;
  const cellHeight = 45;
  const col = Math.floor(x / cellWidth);
  const row = Math.floor(y / cellHeight);
  const index = row * 6 + col;
  
  if (index >= 0 && index < ALL_CHARS.length) {
    const clickedChar = ALL_CHARS[index];
    currentChar = clickedChar;
    charDisplay.textContent = currentChar;
    morseInput.value = '';
    feedback.textContent = '';
    feedback.className = 'feedback';
    morseInput.focus();
  }
}

function drawHeatmap() {
  const ctx = heatmapCanvas.getContext('2d');
  const cellWidth = 70;
  const cellHeight = 45;
  const padding = 5;

  ctx.clearRect(0, 0, heatmapCanvas.width, heatmapCanvas.height);

  ALL_CHARS.forEach((char, index) => {
    const row = Math.floor(index / 6);
    const col = index % 6;
    const x = col * cellWidth;
    const y = row * cellHeight;

    const charStats = stats[char];
    const accuracy = charStats.total > 0 ? charStats.correct / charStats.total : null;
    const color = getColorForAccuracy(accuracy);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + padding, y + padding, cellWidth - padding * 2, cellHeight - padding * 2, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Courier New, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, x + cellWidth / 2, y + cellHeight / 2);

    if (accuracy !== null) {
      ctx.font = '10px sans-serif';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fillText(`${Math.round(accuracy * 100)}%`, x + cellWidth / 2, y + cellHeight / 2 + 14);
    }
  });
}

function updateStats() {
  const accuracy = currentSession.total > 0 
    ? Math.round((currentSession.correct / currentSession.total) * 100) 
    : 0;
  accuracyDisplay.textContent = `${accuracy}%`;
  totalPracticeDisplay.textContent = currentSession.total;

  const charAccuracies = ALL_CHARS
    .filter(char => stats[char].total > 0)
    .map(char => ({
      char,
      accuracy: stats[char].correct / stats[char].total,
      total: stats[char].total
    }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  if (charAccuracies.length > 0) {
    weakestList.innerHTML = charAccuracies.map(item => 
      `<span class="weak-item">${item.char} (${Math.round(item.accuracy * 100)}%)</span>`
    ).join('');
  } else {
    weakestList.innerHTML = '<span class="empty-hint">暂无数据</span>';
  }
}

init();

// main.js

// Elements
const splash = document.getElementById('splash');
const enterBtn = document.getElementById('enter-btn');
const canvas = document.getElementById('visualizer');
const ctx = canvas.getContext('2d');
const playerUi = document.getElementById('player-ui');
const currentTrackLabel = document.getElementById('current-track');
const btnPrev = document.getElementById('btn-prev');
const btnPlayPause = document.getElementById('btn-playpause');
const btnNext = document.getElementById('btn-next');
const notesContainer = document.getElementById('notes-container');

// --- Splash Screen Music Notes Spawner ---
const notesList = ['♪', '♫', '♬', '♩', '♭', '♮'];
let noteSpawnerId;
function spawnNote() {
  if(!notesContainer) return;
  const note = document.createElement('div');
  note.classList.add('music-note');
  note.textContent = notesList[Math.floor(Math.random() * notesList.length)];
  
  // Random start position near center
  const startX = 50 + (Math.random() * 20 - 10);
  const startY = 50 + (Math.random() * 20 - 10);
  note.style.left = `${startX}%`;
  note.style.top = `${startY}%`;
  
  // Random colors
  const hue = Math.floor(Math.random() * 360);
  note.style.color = `hsl(${hue}, 100%, 60%)`;
  
  // Randomize animation duration slightly
  const duration = 2 + Math.random() * 2;
  note.style.animationDuration = `${duration}s`;
  
  notesContainer.appendChild(note);
  
  // Remove after animation
  setTimeout(() => {
    if(notesContainer.contains(note)) {
      note.remove();
    }
  }, duration * 1000);
}

// Start spawning notes only while splash is active
function startNoteSpawner() {
  noteSpawnerId = setInterval(spawnNote, 800);
}
startNoteSpawner();
// -----------------------------------------


// Audio Context and Nodes
let audioCtx;
let analyser;
let source;
let dataArray;
let bufferLength;
let animationId;

// Playlist state
let TOTAL_TRACKS = 20;
let currentTrackIndex = 1;
const audio = new Audio();
audio.crossOrigin = "anonymous";
let isPlaying = false;
let audioInitialized = false;

// Dynamically count available tracks
async function countAvailableTracks() {
  let count = 0;
  for (let i = 1; i <= 20; i++) {
    try {
      const res = await fetch(`./music/${i}.mp3`, { method: 'HEAD' });
      if (res.ok) {
        count = i;
      } else {
        break;
      }
    } catch (e) {
      break;
    }
  }
  if (count > 0) TOTAL_TRACKS = count;
}
countAvailableTracks();

// Resize Canvas
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Initialize Audio
function initAudio() {
  if (audioInitialized) return;
  
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContext();
  
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  bufferLength = analyser.frequencyBinCount;
  dataArray = new Uint8Array(bufferLength);
  
  source = audioCtx.createMediaElementSource(audio);
  source.connect(analyser);
  analyser.connect(audioCtx.destination);
  
  audio.addEventListener('ended', nextTrack);
  
  let errorCount = 0;
  audio.addEventListener('error', (e) => {
    errorCount++;
    if (errorCount >= TOTAL_TRACKS) {
       console.error("No valid tracks found.");
       currentTrackLabel.textContent = `No tracks found`;
       isPlaying = false;
       return;
    }
    currentTrackLabel.textContent = `Skipping Track ${currentTrackIndex}...`;
    nextTrack();
  });

  audio.addEventListener('loadeddata', () => {
    errorCount = 0;
  });

  audioInitialized = true;
}

function loadTrack(index) {
  currentTrackIndex = index;
  audio.src = `./music/${index}.mp3`;
  currentTrackLabel.textContent = `Now Playing: Track ${index}`;
  if (isPlaying) {
    audio.play().catch(e => console.error("Playback failed:", e));
  }
}

// --- Idle Mouse Logic ---
let idleTimeout;
function resetIdleTimer() {
  if (!playerUi) return;
  playerUi.classList.remove('idle');
  document.body.classList.remove('idle-cursor');
  clearTimeout(idleTimeout);
  
  // Only hide if we are past the splash screen and music is playing
  if (!splash.classList.contains('hidden') || !isPlaying) return;

  idleTimeout = setTimeout(() => {
    playerUi.classList.add('idle');
    document.body.classList.add('idle-cursor');
  }, 3000);
}

document.addEventListener('mousemove', resetIdleTimer);
document.addEventListener('click', resetIdleTimer);

function playPause() {
  if (!audioInitialized) initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  if (audio.paused) {
    audio.play().then(() => {
      isPlaying = true;
      btnPlayPause.textContent = "⏸";
      resetIdleTimer();
    }).catch(e => console.error("Playback blocked or failed:", e));
  } else {
    audio.pause();
    isPlaying = false;
    btnPlayPause.textContent = "▶";
    playerUi.classList.remove('idle');
    document.body.classList.remove('idle-cursor');
    clearTimeout(idleTimeout);
  }
}

function nextTrack() {
  currentTrackIndex++;
  if (currentTrackIndex > TOTAL_TRACKS) currentTrackIndex = 1;
  loadTrack(currentTrackIndex);
}

function prevTrack() {
  currentTrackIndex--;
  if (currentTrackIndex < 1) currentTrackIndex = TOTAL_TRACKS;
  loadTrack(currentTrackIndex);
}

// --- 3D Visualizer Engine ---
let time = 0;
const stars = [];
const numStars = 500;

// Initialize stars
for(let i=0; i<numStars; i++) {
  stars.push({
    x: (Math.random() - 0.5) * 2000,
    y: (Math.random() - 0.5) * 2000,
    z: Math.random() * 2000,
    colorHue: Math.random() * 360
  });
}

function drawVisualizer() {
  animationId = requestAnimationFrame(drawVisualizer);
  
  time += 0.005;
  
  if (audioInitialized && isPlaying) {
    analyser.getByteFrequencyData(dataArray);
  } else {
    if (!dataArray) dataArray = new Uint8Array(256).fill(0);
    for (let i = 0; i < dataArray.length; i++) {
      dataArray[i] = Math.max(0, dataArray[i] - 1);
    }
  }
  
  // Calculate frequency bands
  let bassSum = 0;
  let midSum = 0;
  let highSum = 0;
  for(let i = 0; i < 10; i++) bassSum += dataArray[i];
  for(let i = 10; i < 40; i++) midSum += dataArray[i];
  for(let i = 40; i < 100; i++) highSum += dataArray[i];
  
  const bassAvg = bassSum / 10;
  const midAvg = midSum / 30;
  const highAvg = highSum / 60;

  // Clear background with trail effect
  ctx.fillStyle = `rgba(5, 5, 10, ${0.1 + (bassAvg/255)*0.2})`; // Darker trail on bass hits
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;

  // The base speed + intense speed on bass
  const speed = 2 + Math.pow(bassAvg / 255, 3) * 50; 
  const fov = 300 + (midAvg / 255) * 200; // FOV warps with mids

  // Render 3D Stars/Tunnel
  ctx.lineWidth = 2;
  for(let i = 0; i < numStars; i++) {
    const star = stars[i];
    
    // Twist effect based on highs
    const angle = (highAvg / 255) * 0.05;
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const nx = star.x * c - star.y * s;
    const ny = star.x * s + star.y * c;
    star.x = nx;
    star.y = ny;

    // Move closer to camera
    star.z -= speed;
    
    // Reset if behind camera
    if (star.z < 1) {
      star.z = 2000;
      star.x = (Math.random() - 0.5) * 2000;
      star.y = (Math.random() - 0.5) * 2000;
    }

    // 3D Projection
    const projX = (star.x / star.z) * fov + centerX;
    const projY = (star.y / star.z) * fov + centerY;
    
    // Calculate previous position for line drawing (motion blur effect)
    const prevZ = star.z + speed * 2;
    const prevProjX = (star.x / prevZ) * fov + centerX;
    const prevProjY = (star.y / prevZ) * fov + centerY;

    // Shift colors violently on strong bass, otherwise slow rotation
    const hue = (star.colorHue + time * 100 + (bassAvg > 200 ? 180 : 0)) % 360;
    const opacity = Math.min(1, (2000 - star.z) / 1000);
    const brightness = 50 + (bassAvg/255)*50;
    
    ctx.strokeStyle = `hsla(${hue}, 100%, ${brightness}%, ${opacity})`;
    
    ctx.beginPath();
    ctx.moveTo(prevProjX, prevProjY);
    ctx.lineTo(projX, projY);
    ctx.stroke();

    // Draw glowing node at the end if it's close
    if (star.z < 500) {
      ctx.fillStyle = `hsla(${hue}, 100%, 80%, ${opacity})`;
      ctx.beginPath();
      ctx.arc(projX, projY, 2 + (bassAvg/255)*5, 0, Math.PI*2);
      ctx.fill();
    }
  }
  
  // Draw an inner pulsing core depending on bass
  if (bassAvg > 50) {
      const coreHue = (time * 200) % 360;
      const coreRadius = (bassAvg/255) * 150;
      const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, coreRadius);
      gradient.addColorStop(0, `hsla(${coreHue}, 100%, 80%, 0.8)`);
      gradient.addColorStop(1, `hsla(${coreHue}, 100%, 50%, 0)`);
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(centerX, centerY, coreRadius, 0, Math.PI*2);
      ctx.fill();
  }
}

// Event Listeners
enterBtn.addEventListener('click', () => {
  splash.classList.add('hidden');
  playerUi.classList.remove('hidden');
  
  // Stop spawning splash notes
  clearInterval(noteSpawnerId);
  
  // Init and play
  initAudio();
  loadTrack(1);
  playPause();
  
  if (!animationId) drawVisualizer();
});

btnPrev.addEventListener('click', prevTrack);
btnNext.addEventListener('click', nextTrack);
btnPlayPause.addEventListener('click', playPause);

// Pre-start visualizer background animation
drawVisualizer();

<template>
  <div class="recordings-player">
    <audio
      :key="selectedIndex"
      ref="audio"
      :src="urls[selectedIndex]"
      preload="metadata"
      :muted="muted"
      @loadedmetadata="syncPosition"
      @durationchange="syncPosition"
      @timeupdate="syncPosition"
      @play="playing = true"
      @pause="playing = false"
      @ended="playing = false"
      @error="showPlaybackError"
    />

    <ol class="recordings-list" aria-label="Записи звонков">
      <li v-for="(_, index) in urls" :key="index">
        <button type="button" class="recording-option" :aria-pressed="index === selectedIndex" @click="selectRecording(index)">
          Запись {{ index + 1 }}
        </button>
      </li>
    </ol>

    <div class="playback-panel">
      <div class="playback-timeline">
        <span>{{ formatTime(position) }}</span>
        <input
          type="range"
          aria-label="Позиция воспроизведения"
          :value="position"
          :max="duration"
          :disabled="!duration || failed"
          min="0"
          step="0.1"
          @input="seekTo(Number($event.target.value))"
        />
        <span>{{ duration ? formatTime(duration) : '—' }}</span>
      </div>
      <div class="playback-controls">
        <div class="playback-transport">
          <button type="button" class="playback-button" :disabled="!duration || failed" aria-label="Назад на 5 секунд" @click="skipBy(-5)">−5 с</button>
          <button
            type="button"
            class="playback-button playback-button--main"
            :disabled="failed"
            :aria-label="playing ? 'Пауза' : 'Воспроизвести'"
            :title="playing ? 'Пауза' : 'Воспроизвести'"
            @click="togglePlayback"
          >
            <el-icon aria-hidden="true"><VideoPause v-if="playing" /><VideoPlay v-else /></el-icon>
          </button>
          <button type="button" class="playback-button" :disabled="!duration || failed" aria-label="Вперёд на 5 секунд" @click="skipBy(5)">+5 с</button>
        </div>
        <div class="playback-options">
          <label class="playback-speed">
            <span>Скорость</span>
            <select v-model.number="rate" @change="applyRate">
              <option v-for="speed in speeds" :key="speed" :value="speed">{{ speed }}×</option>
            </select>
          </label>
          <button type="button" class="playback-button playback-mute" :aria-pressed="muted" @click="muted = !muted">Без звука</button>
        </div>
      </div>
      <p v-if="message" class="playback-error" role="alert">{{ message }}</p>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { VideoPause, VideoPlay } from '@element-plus/icons-vue'

defineProps({ urls: { type: Array, required: true } })

const audio = ref(null)
const selectedIndex = ref(0)
const position = ref(0)
const duration = ref(0)
const playing = ref(false)
const muted = ref(false)
const rate = ref(1)
const failed = ref(false)
const message = ref('')
const speeds = [0.75, 1, 1.25, 1.5, 2]

function formatTime(seconds) {
  const total = Math.floor(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function selectRecording(index) {
  if (index === selectedIndex.value) return
  audio.value?.pause()
  selectedIndex.value = index
  position.value = 0
  duration.value = 0
  playing.value = false
  failed.value = false
  message.value = ''
}

function syncPosition(event) {
  const player = event.currentTarget
  if (player !== audio.value) return
  position.value = player.currentTime
  duration.value = Number.isFinite(player.duration) ? player.duration : 0
}

function seekTo(seconds) {
  if (!audio.value || !duration.value) return
  audio.value.currentTime = Math.min(duration.value, Math.max(0, seconds))
  position.value = audio.value.currentTime
}

function skipBy(seconds) {
  if (audio.value) seekTo(audio.value.currentTime + seconds)
}

function applyRate() {
  if (audio.value) audio.value.playbackRate = rate.value
}

async function togglePlayback() {
  const player = audio.value
  if (!player) return
  if (!player.paused) {
    player.pause()
    return
  }

  message.value = ''
  applyRate()
  try {
    await player.play()
  } catch (error) {
    if (player === audio.value && error.name !== 'AbortError' && !failed.value) {
      message.value = 'Не удалось воспроизвести запись. Попробуйте ещё раз.'
    }
  }
}

function showPlaybackError(event) {
  if (event.currentTarget !== audio.value) return
  failed.value = true
  playing.value = false
  message.value = 'Не удалось загрузить запись. Возможно, ссылка больше недоступна.'
}

onBeforeUnmount(() => audio.value?.pause())
</script>

<style scoped>
.recordings-player {
  --player-control-bg:var(--el-bg-color);
  --player-control-hover:var(--el-fill-color);
  --player-control-selected:var(--el-fill-color-dark);
  --player-control-border:var(--el-border-color);
  display:grid;
  gap:12px;
}
.recordings-list {
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  max-height:150px;
  overflow:auto;
  margin:0;
  padding:2px;
  list-style:none;
}
.recording-option {
  padding:6px 10px;
  border:1px solid var(--player-control-border);
  border-radius:8px;
  background:var(--player-control-bg);
  color:var(--el-text-color-primary);
  font:inherit;
  cursor:pointer;
}
.recording-option[aria-pressed="true"] {
  border-color:var(--el-text-color-secondary);
  background:var(--player-control-selected);
}
.playback-panel {
  padding:12px;
  border:1px solid var(--el-border-color-lighter);
  border-radius:12px;
  background:var(--el-fill-color-light);
}
.playback-timeline {
  display:grid;
  grid-template-columns:minmax(5ch, auto) minmax(0, 1fr) minmax(5ch, auto);
  align-items:center;
  gap:10px;
  font-variant-numeric:tabular-nums;
}
.playback-timeline span:last-child { text-align:right; }
.playback-timeline input { width:100%; margin:0; accent-color:var(--el-text-color-primary); }
.playback-controls { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px 16px; margin-top:10px; }
.playback-transport, .playback-options, .playback-speed { display:flex; align-items:center; gap:6px; }
.playback-options { flex-wrap:wrap; }
.playback-button, .playback-speed select {
  height:32px;
  padding:0 8px;
  border:1px solid var(--player-control-border);
  border-radius:7px;
  background:var(--player-control-bg);
  color:var(--el-text-color-primary);
  font:inherit;
  font-size:13px;
  cursor:pointer;
}
.playback-button:hover:not(:disabled), .playback-speed select:hover, .recording-option:hover:not([aria-pressed="true"]) { background:var(--player-control-hover); }
.playback-button:disabled { opacity:.45; cursor:not-allowed; }
.playback-transport .playback-button { min-width:44px; }
.playback-button--main {
  display:inline-grid;
  padding:0;
  place-items:center;
  background:var(--player-control-selected);
  font-size:18px;
}
.playback-mute[aria-pressed="true"] { background:var(--player-control-selected); border-color:var(--el-text-color-secondary); }
.recordings-player :is(button, input, select):focus-visible {
  outline:2px solid var(--el-text-color-primary);
  outline-offset:2px;
}
.playback-error { margin:12px 0 0; color:var(--el-color-danger); }
</style>

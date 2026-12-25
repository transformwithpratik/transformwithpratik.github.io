"""Word timings for a voice file (runs inside the bridge's virtualenv on GitHub Actions).
Usage: python words.py voice.wav words.json [model]   (the script text arrives on stdin as a hint)
Writes [[word, start, end], ...] in seconds.
"""
import json, sys
from faster_whisper import WhisperModel

wav, out = sys.argv[1], sys.argv[2]
name = sys.argv[3] if len(sys.argv) > 3 else "base.en"
hint = sys.stdin.read().strip()[:600] or None
model = WhisperModel(name, device="cpu", compute_type="int8")
segments, _ = model.transcribe(wav, language="en", beam_size=5, word_timestamps=True,
                               initial_prompt=hint, condition_on_previous_text=False)
words = [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segments for w in (s.words or [])]
json.dump(words, open(out, "w"))
print(len(words), "words")

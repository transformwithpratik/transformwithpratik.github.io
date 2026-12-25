#!/usr/bin/env python3
"""Gemini bridge for Transform with Pratik.

Runs on GitHub Actions, which has open internet and the GEMINI_API_KEY secret. Claude pushes a
job file to jobs/<id>.json on the gemini-jobs branch; this script makes the voice (Gemini TTS
with Pratik's cloned voice or a prebuilt one) or an AI video clip (Gemini Omni), writes
results/<id>/, and the workflow commits the results back. Standard library only; word timings
use faster-whisper in a throwaway virtualenv, installed only when a job asks for them.

Job types (see README.md): tts, video, check. Failed jobs still get results/<id>/status.json
with "ok": false and the error, so the caller can read what went wrong without the Actions logs.
"""
import base64, datetime, glob, io, json, os, re, shutil, struct, subprocess, sys, time
import urllib.error, urllib.parse, urllib.request, wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://generativelanguage.googleapis.com/v1beta"
KEY = os.environ.get("GEMINI_API_KEY", "").strip()
VOICE_ID = os.environ.get("GEMINI_VOICE_ID", "").strip()
CFG = json.load(open(os.path.join(ROOT, "config.json")))
ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
STOP = ("HTTP 401 ", "HTTP 403 ", "HTTP 429 ")  # bad key, no access or quota: every request shape gets the same answer


def log(*a):
    print(*a, flush=True)


def now():
    return datetime.datetime.now(datetime.timezone.utc)


def iso(t=None):
    return (t or now()).strftime("%Y-%m-%dT%H:%M:%SZ")


# ---------------------------------------------------------------- Gemini API
def request(method, path, body=None, timeout=600, raw=False):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(path if path.startswith("https://") else API + path, data=data, method=method,
                                 headers={"Content-Type": "application/json", "x-goog-api-key": KEY})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            payload = r.read()
            return payload if raw else json.loads(payload or b"{}")
    except urllib.error.HTTPError as e:
        text = e.read().decode("utf-8", "replace")
        try:
            text = json.loads(text).get("error", {}).get("message", text)
        except Exception:
            pass
        raise RuntimeError(f"HTTP {e.code} {method} {path.split('?')[0].replace(API, '')}: {text[:700]}")


def walk(obj):
    stack = [obj]
    while stack:
        o = stack.pop(0)
        if isinstance(o, dict):
            yield o
            stack.extend(o.values())
        elif isinstance(o, list):
            stack.extend(o)


def find_media(resp, kind):
    """First base64 blob in the response whose mime type (or type) is audio/... or video/..."""
    for o in walk(resp):
        mime = str(o.get("mimeType") or o.get("mime_type") or "")
        data = o.get("data")
        if isinstance(data, str) and len(data) > 64 and (mime.startswith(kind) or o.get("type") == kind):
            return base64.b64decode(data), mime or kind
    for o in walk(resp):  # delivery by link instead of inline data
        mime = str(o.get("mimeType") or o.get("mime_type") or "")
        uri = o.get("uri") or o.get("downloadUri") or o.get("download_uri")
        if isinstance(uri, str) and uri.startswith("https://") and (mime.startswith(kind) or o.get("type") == kind):
            return download(uri), mime or kind
    return None, None


def download(uri):
    for _ in range(60):  # a file can take a moment to become ACTIVE
        try:
            return request("GET", uri, timeout=600, raw=True)
        except RuntimeError as e:
            if "HTTP 404" not in str(e) and "HTTP 409" not in str(e):
                raise
            time.sleep(10)
    raise RuntimeError("the generated file never became downloadable")


def wait_interaction(r, limit=1200):
    t0 = time.time()
    while str(r.get("status", "")).lower() in ("in_progress", "queued", "running", "pending") and r.get("id"):
        if time.time() - t0 > limit:
            raise RuntimeError(f"still {r.get('status')} after {limit} s")
        time.sleep(10)
        r = request("GET", "/interactions/" + urllib.parse.quote(str(r["id"]), safe=""))
    return r


# ---------------------------------------------------------------- audio helpers
def audio_file(raw, mime):
    """(bytes, ext). Raw 16-bit PCM (audio/L16 or pcm) is wrapped in a WAV header."""
    mime = (mime or "").lower()
    if raw[:4] == b"RIFF":
        return raw, "wav"
    if "mpeg" in mime or "mp3" in mime:
        return raw, "mp3"
    if "ogg" in mime or "opus" in mime:
        return raw, "ogg"
    m = re.search(r"rate=(\d+)", mime)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(int(m.group(1)) if m else 24000)
        w.writeframes(raw)
    return buf.getvalue(), "wav"


def wav_parts(b):
    with wave.open(io.BytesIO(b)) as w:
        return w.getframerate(), w.getnchannels(), w.getsampwidth(), w.readframes(w.getnframes())


def write_wav(path, rate, ch, sw, frames):
    with wave.open(path, "wb") as w:
        w.setnchannels(ch)
        w.setsampwidth(sw)
        w.setframerate(rate)
        w.writeframes(frames)


def mp4_duration(b):
    i = b.find(b"mvhd")
    if i < 0 or len(b) < i + 36:
        return None
    if b[i + 4] == 1:
        ts, du = struct.unpack(">I", b[i + 24:i + 28])[0], struct.unpack(">Q", b[i + 28:i + 36])[0]
    else:
        ts, du = struct.unpack(">I", b[i + 16:i + 20])[0], struct.unpack(">I", b[i + 20:i + 24])[0]
    return round(du / ts, 3) if ts else None


# ---------------------------------------------------------------- voice
def resolve_voice(name):
    name = str(name or "pratik").strip()
    if name.lower() in ("pratik", "clone", "me", "my voice"):
        if not VOICE_ID:
            raise RuntimeError("GEMINI_VOICE_ID secret is missing: add the voice_... ID from AI Studio as a "
                               "repository secret (Settings > Secrets and variables > Actions)")
        return VOICE_ID, "clone"
    if name.startswith(("voice_", "voicekey_")):
        return name, "custom"
    if name.lower() == "default":
        return CFG["default_prebuilt_voice"], "prebuilt"
    if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{1,40}", name):
        raise RuntimeError("voice must be 'pratik', 'default' or a prebuilt voice name such as Puck")
    return name, "prebuilt"


def synthesize(text, voice, style, model):
    """Try the documented request shapes in turn; return (audio bytes, mime, shape used)."""
    shapes = []
    part = {"text": text}
    if style:
        part["speech_metadata"] = {"style": style}
    shapes.append(("generateContent", f"/models/{model}:generateContent", {
        "contents": [{"role": "user", "parts": [part]}],
        "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"voice": voice}}}}))
    content = {"type": "text", "text": text}
    if style:
        content["annotations"] = [{"type": "speech_metadata", "style": style}]
    shapes.append(("interactions", "/interactions", {
        "model": model, "input": [{"type": "user_input", "content": [content]}],
        "response_format": {"type": "audio"}, "generation_config": {"speech_config": [{"voice": voice}]}}))
    shapes.append(("generateContent-no-style", f"/models/{model}:generateContent", {
        "contents": [{"role": "user", "parts": [{"text": text}]}],
        "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"voice": voice}}}}))
    if not voice.startswith(("voice_", "voicekey_")):
        shapes.append(("generateContent-legacy", f"/models/{model}:generateContent", {
            "contents": [{"role": "user", "parts": [{"text": text}]}],
            "generationConfig": {"responseModalities": ["AUDIO"],
                                 "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}))
    errors = []
    for label, path, body in shapes:
        try:
            r = wait_interaction(request("POST", path, body))
        except RuntimeError as e:
            errors.append(f"{label}: {e}")
            if str(e).startswith(STOP):
                break
            continue
        raw, mime = find_media(r, "audio")
        if raw:
            return raw, mime, label
        errors.append(f"{label}: no audio in the response ({json.dumps(r)[:300]})")
    raise RuntimeError(" | ".join(errors))


def synthesize_any(text, voice, style, model):
    try:
        return synthesize(text, voice, style, model) + (model,)
    except RuntimeError as e:
        fb = CFG.get("tts_fallback_model")
        if not fb or fb == model or any(c.strip() in str(e) for c in STOP):
            raise
        log(f"  {model} failed, trying {fb}: {str(e)[:200]}")
        return synthesize(text, voice, style, fb) + (fb,)


def whisper_words(wav_path, prompt, out_json):
    venv = os.path.join(ROOT, ".venv")
    py = os.path.join(venv, "bin", "python")
    if not os.path.exists(py):
        try:
            subprocess.run([sys.executable, "-m", "venv", venv], check=True)
        except Exception:
            subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--user", "--break-system-packages",
                            "virtualenv"], check=True)
            subprocess.run([sys.executable, "-m", "virtualenv", "-q", venv], check=True)
        subprocess.run([py, "-m", "pip", "install", "-q", "--disable-pip-version-check", "faster-whisper"],
                       check=True, timeout=1200)
    subprocess.run([py, os.path.join(ROOT, "bridge", "words.py"), wav_path, out_json,
                    CFG.get("whisper_model", "base.en")], input=prompt, text=True, check=True, timeout=1200)
    return json.load(open(out_json))


def run_tts(job, out_dir, ledger):
    lines = job.get("lines") or ([job["text"]] if job.get("text") else [])
    lines = [str(x).strip() for x in lines if str(x).strip()]
    if not lines:
        raise RuntimeError("a tts job needs 'lines' (one sentence per line) or 'text'")
    chars = sum(len(x) for x in lines)
    if chars > CFG["max_chars_per_tts_job"]:
        raise RuntimeError(f"script is {chars} characters; the limit is {CFG['max_chars_per_tts_job']} (config.json)")
    voice, kind = resolve_voice(job.get("voice", "pratik"))
    style = job.get("style", CFG["default_style"])
    model = job.get("model") or CFG["tts_model"]
    mode = job.get("mode", "whole")
    res = {"voice_kind": kind, "mode": mode, "characters": chars}
    wav_path = os.path.join(out_dir, "voice.wav")
    if mode == "lines":  # one request per sentence: exact line starts, slightly less natural flow
        parts, starts = [], []
        for ln in lines:
            raw, mime, shape, used = synthesize_any(ln, voice, style, model)
            b, ext = audio_file(raw, mime)
            if ext != "wav":
                raise RuntimeError(f"per-line mode needs WAV or PCM audio, got {mime}")
            parts.append(wav_parts(b))
        rate, ch, sw = parts[0][:3]
        if any(p[:3] != (rate, ch, sw) for p in parts):
            raise RuntimeError("the lines came back in different audio formats")
        frame = ch * sw
        pcm = bytearray(b"\x00" * int(rate * 0.1) * frame)
        for p in parts:
            starts.append(round(len(pcm) / (rate * frame), 3))
            pcm += p[3] + b"\x00" * int(rate * CFG.get("line_gap_seconds", 0.2)) * frame
        write_wav(wav_path, rate, ch, sw, bytes(pcm))
        json.dump({"lines": [{"text": t, "s": s} for t, s in zip(lines, starts)]},
                  open(os.path.join(out_dir, "line_starts.json"), "w"), indent=1)
        ext = "wav"
    else:  # the whole script in one request: natural flow; timings come from words.json
        raw, mime, shape, used = synthesize_any(" ".join(lines), voice, style, model)
        b, ext = audio_file(raw, mime)
        wav_path = os.path.join(out_dir, f"voice.{ext}")
        open(wav_path, "wb").write(b)
    res.update({"model": used, "request_shape": shape, "file": os.path.basename(wav_path)})
    if ext == "wav":
        with wave.open(wav_path) as w:
            res["duration"] = round(w.getnframes() / w.getframerate(), 3)
            res["sample_rate"] = w.getframerate()
    if job.get("words", True) and ext == "wav":
        try:
            words = whisper_words(wav_path, " ".join(lines), os.path.join(out_dir, "words.json"))
            res["words"] = len(words)
        except Exception as e:
            res["words_error"] = str(e)[:400]
    secs = res.get("duration", chars / 15.0)
    usd = secs * 25 * CFG["tts_usd_per_million_audio_tokens"] / 1e6
    res["est_cost_usd"] = round(usd, 4)
    ledger["tts_jobs"] += 1
    ledger["tts_seconds"] = round(ledger["tts_seconds"] + secs, 1)
    ledger["est_usd"] = round(ledger["est_usd"] + usd, 4)
    return res


# ---------------------------------------------------------------- video
def run_video(job, out_dir, ledger):
    prompt = str(job.get("prompt", "")).strip()
    if not prompt:
        raise RuntimeError("a video job needs a 'prompt'")
    cap, per = CFG["video_monthly_cap_seconds"], CFG["video_max_seconds_per_job"]
    secs = max(3, min(per, int(job.get("seconds", 8))))
    if ledger["video_seconds"] + secs > cap:
        raise RuntimeError(f"monthly AI-video cap reached ({ledger['video_seconds']:.0f} of {cap} s used); "
                           "raise video_monthly_cap_seconds in config.json to allow more")
    fmt = {"type": "video", "aspect_ratio": job.get("aspect_ratio", "9:16"),
           "resolution": job.get("resolution", CFG["video_resolution"])}
    text = f"{prompt}\nOne continuous shot, about {secs} seconds long."
    models = [job.get("model") or CFG["video_model"]]
    if CFG.get("video_fallback_model") and CFG["video_fallback_model"] not in models:
        models.append(CFG["video_fallback_model"])
    errors = []
    for model in models:
        for body in ({"model": model, "input": text, "response_format": fmt,
                      "background": False, "store": False, "stream": False},
                     {"model": model, "input": text, "response_format": fmt}):
            try:
                r = wait_interaction(request("POST", "/interactions", body, timeout=1200))
            except RuntimeError as e:
                errors.append(f"{model}: {e}")
                if str(e).startswith(STOP):
                    raise RuntimeError(" | ".join(errors))
                continue
            raw, mime = find_media(r, "video")
            if not raw:
                errors.append(f"{model}: no video in the response ({json.dumps(r)[:300]})")
                continue
            open(os.path.join(out_dir, "clip.mp4"), "wb").write(raw)
            dur = mp4_duration(raw) or float(secs)
            usd = dur * CFG["video_tokens_per_second"] * CFG["video_usd_per_million_tokens"] / 1e6
            ledger["video_jobs"] += 1
            ledger["video_seconds"] = round(ledger["video_seconds"] + dur, 1)
            ledger["est_usd"] = round(ledger["est_usd"] + usd, 4)
            return {"model": model, "file": "clip.mp4", "duration": dur, "bytes": len(raw),
                    "aspect_ratio": fmt["aspect_ratio"], "resolution": fmt["resolution"], "est_cost_usd": round(usd, 3)}
    raise RuntimeError(" | ".join(errors))


# ---------------------------------------------------------------- check
def run_check(job):
    out = {}
    r = request("GET", "/models?pageSize=1000")
    names = [str(m.get("name", "")) for m in r.get("models", [])]
    out.update({"key_ok": True, "models_listed": len(names),
                "tts_model_listed": any(n.endswith("/" + CFG["tts_model"]) for n in names),
                "video_model_listed": any(n.endswith("/" + CFG["video_model"]) for n in names)})
    if not VOICE_ID:
        out.update({"voice_ok": False, "voice_error": "GEMINI_VOICE_ID secret is missing"})
    elif VOICE_ID.startswith("voicekey_"):
        out.update({"voice_ok": True, "voice_note": "stateless voice key (expires after 7 days): prefer a voice_... ID"})
    else:
        try:
            v = request("GET", "/voices/" + urllib.parse.quote(VOICE_ID, safe=""))
            out.update({"voice_ok": True, "voice_name": v.get("displayName") or v.get("display_name"),
                        "voice_type": v.get("type"), "voice_expires": v.get("expireTime") or v.get("expire_time")})
        except RuntimeError as e:
            out.update({"voice_ok": False, "voice_error": str(e)[:300]})
    return out


# ---------------------------------------------------------------- bookkeeping
def ledger_load():
    path = os.path.join(ROOT, "ledger", now().strftime("%Y-%m") + ".json")
    base = {"tts_jobs": 0, "tts_seconds": 0.0, "video_jobs": 0, "video_seconds": 0.0, "est_usd": 0.0}
    if os.path.exists(path):
        base.update(json.load(open(path)))
    return path, base


def prune():
    """Drop results and job files older than keep_days so a shallow clone stays small."""
    limit = now() - datetime.timedelta(days=CFG.get("keep_days", 21))
    for st in glob.glob(os.path.join(ROOT, "results", "*", "status.json")):
        try:
            done = datetime.datetime.strptime(json.load(open(st)).get("finished_at", ""), "%Y-%m-%dT%H:%M:%SZ")
        except Exception:
            continue
        if done.replace(tzinfo=datetime.timezone.utc) < limit:
            jid = os.path.basename(os.path.dirname(st))
            shutil.rmtree(os.path.dirname(st), ignore_errors=True)
            jf = os.path.join(ROOT, "jobs", jid + ".json")
            if os.path.exists(jf):
                os.remove(jf)
            log("pruned", jid)


def main():
    os.makedirs(os.path.join(ROOT, "results"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "ledger"), exist_ok=True)
    prune()
    lpath, ledger = ledger_load()
    ran = 0
    for jp in sorted(glob.glob(os.path.join(ROOT, "jobs", "*.json"))):
        jid = os.path.splitext(os.path.basename(jp))[0]
        if not ID_RE.match(jid):
            log("skipping job with a bad name:", jid)
            continue
        out_dir = os.path.join(ROOT, "results", jid)
        st_path = os.path.join(out_dir, "status.json")
        try:
            job = json.load(open(jp))
        except Exception as e:
            job = {"_bad": str(e)}
        rerun = int(job.get("rerun", 0)) if isinstance(job.get("rerun", 0), (int, float, str)) else 0
        if os.path.exists(st_path):
            try:
                if int(json.load(open(st_path)).get("rerun", 0)) >= rerun:
                    continue
            except Exception:
                pass
            shutil.rmtree(out_dir)
        os.makedirs(out_dir, exist_ok=True)
        status = {"id": jid, "type": job.get("type", "tts"), "rerun": rerun, "started_at": iso()}
        log(f"[{jid}] {status['type']}")
        try:
            if "_bad" in job:
                raise RuntimeError(f"job file is not valid JSON: {job['_bad']}")
            if not KEY:
                raise RuntimeError("GEMINI_API_KEY secret is missing (Settings > Secrets and variables > Actions)")
            kind = status["type"]
            if kind == "tts":
                status.update(run_tts(job, out_dir, ledger))
            elif kind == "video":
                status.update(run_video(job, out_dir, ledger))
            elif kind == "check":
                status.update(run_check(job))
            else:
                raise RuntimeError(f"unknown job type {kind!r} (use tts, video or check)")
            status["ok"] = True
        except Exception as e:
            status.update({"ok": False, "error": str(e)[:1500]})
            log(f"[{jid}] ERROR: {status['error']}")
        status["finished_at"] = iso()
        json.dump(status, open(st_path, "w"), indent=1)
        log(f"[{jid}] {'ok' if status['ok'] else 'failed'}")
        ran += 1
    json.dump(ledger, open(lpath, "w"), indent=1)
    log(f"done: {ran} job(s) | this month: {ledger}")


if __name__ == "__main__":
    main()

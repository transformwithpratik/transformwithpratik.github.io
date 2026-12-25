"""Make the reel's voice with Gemini (Pratik's cloned voice by default) through the gemini-jobs
bridge, then write word timings in the same format as voice_timing.py.

The chat workspace can't reach Google's API, so the job goes through GitHub: this script pushes
jobs/<id>.json to the gemini-jobs branch, GitHub Actions calls Gemini with the secret key, and the
result comes back on the same branch. Needs push access to the repo (add_repo with access push).

Usage: python3 gemini_voice.py <job_id> lines.json out_dir [--voice pratik|Puck|...] [--style "..."]
                               [--mode whole|lines] [--timeout 900]
Writes out_dir/voice.wav, out_dir/timing.json ({duration, lines: [{text, s, d}], words: [[w, start]]})
and out_dir/timing.js (window.REAL_STARTS). Exits 1 with the bridge's error if the job fails:
then fall back to a voice note (or the vidIQ voice) and tell Pratik what failed.
"""
import argparse, difflib, json, os, shutil, subprocess, sys, tempfile, time, wave

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_timing import spoken, syllables  # noqa: E402

REPO = "https://github.com/transformwithpratik/transformwithpratik.github.io"
BRANCH = "gemini-jobs"
GIT_ID = ["-c", "user.name=Claude (reel builder)", "-c", "user.email=noreply@anthropic.com"]


def git(args, cwd, check=True):
    r = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError(f"git {' '.join(args[:2])} failed: {r.stderr.strip()[:300]}")
    return r


def push_job(job_id, job):
    """Commit jobs/<id>.json on a fresh shallow clone and push; retry on a race. Returns (clone dir, rerun)."""
    last = ""
    for attempt in range(4):
        wt = tempfile.mkdtemp(prefix="gemini-jobs-")
        git(["clone", "-q", "--depth", "1", "-b", BRANCH, REPO, wt], cwd="/")
        st = os.path.join(wt, "results", job_id, "status.json")
        jf = os.path.join(wt, "jobs", f"{job_id}.json")
        rerun = 0
        if os.path.exists(st):
            rerun = int(json.load(open(st)).get("rerun", 0)) + 1
        elif os.path.exists(jf):
            rerun = int(json.load(open(jf)).get("rerun", 0)) + 1
        os.makedirs(os.path.dirname(jf), exist_ok=True)
        json.dump(dict(job, rerun=rerun), open(jf, "w"), indent=1)
        git(["add", jf], wt)
        git(GIT_ID + ["commit", "-q", "-m", f"job {job_id}"], wt)
        r = git(["push", "-q", "origin", f"HEAD:{BRANCH}"], wt, check=False)
        if r.returncode == 0:
            return wt, rerun
        last = r.stderr.strip()
        shutil.rmtree(wt, ignore_errors=True)
        time.sleep(5)
    raise RuntimeError("could not push the job: " + last[:300])


def wait_result(wt, job_id, rerun, timeout):
    t0 = time.time()
    while time.time() - t0 < timeout:
        time.sleep(15)
        if git(["fetch", "-q", "--depth", "1", "origin", BRANCH], wt, check=False).returncode:
            continue
        r = git(["show", f"FETCH_HEAD:results/{job_id}/status.json"], wt, check=False)
        if r.returncode == 0:
            st = json.loads(r.stdout)
            if int(st.get("rerun", 0)) >= rerun:
                git(["reset", "-q", "--hard", "FETCH_HEAD"], wt)
                return st
        print(f"  waiting for the bridge... {int(time.time() - t0)} s", flush=True)
    raise RuntimeError(f"no result after {timeout} s (check the repo's Actions tab: is the workflow enabled "
                       "and are the GEMINI_API_KEY / GEMINI_VOICE_ID secrets set?)")


def subtokens(token):
    return [t for t in spoken(token).replace("'", "").split() if t]


def align_words(lines, words, audio_end):
    """Map whisper words ([w, start, end]) onto the script's tokens (ln.split()), as voice_timing.py
    numbers them. Unmatched tokens are spread by syllables between matched neighbours."""
    toks = [(li, t) for li, ln in enumerate(lines) for t in ln.split()]
    a, a_owner = [], []
    for ti, (_, t) in enumerate(toks):
        for s in subtokens(t):
            a.append(s)
            a_owner.append(ti)
    b, b_time = [], []
    for w, s, e in words:
        subs = subtokens(w)
        for k, sub in enumerate(subs):
            b.append(sub)
            b_time.append(s + (e - s) * k / max(1, len(subs)))
    starts = [None] * len(toks)
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            ti = a_owner[blk.a + k]
            t = b_time[blk.b + k]
            if starts[ti] is None or t < starts[ti]:
                starts[ti] = t
    known = [i for i, s in enumerate(starts) if s is not None]
    if len(known) < max(2, len(toks) // 3):
        raise RuntimeError(f"only {len(known)} of {len(toks)} words matched the transcript")
    last = -1.0
    for i in range(len(toks)):  # keep starts increasing: drop matches that jump backwards
        if starts[i] is None:
            continue
        if starts[i] < last:
            starts[i] = None
        else:
            last = starts[i]
    wts = [syllables(t) + 0.35 for _, t in toks]
    n_tok, i = len(toks), 0
    while i < n_tok:  # fill each run of unmatched tokens between its matched neighbours
        if starts[i] is not None:
            i += 1
            continue
        j = i
        while j < n_tok and starts[j] is None:
            j += 1
        p = i - 1
        t0 = starts[p] if p >= 0 else (words[0][1] if words else 0.0)
        t1 = starts[j] if j < n_tok else (words[-1][2] if words else audio_end)
        acc = wts[p] if p >= 0 else 0.0
        total = acc + sum(wts[i:j])
        for k in range(i, j):
            starts[k] = t0 + (t1 - t0) * acc / total
            acc += wts[k]
        i = j
    out_words = [[t, round(s, 3)] for (_, t), s in zip(toks, starts)]
    out_lines = []
    for li, ln in enumerate(lines):
        first = next(i for i, (l2, _) in enumerate(toks) if l2 == li)
        out_lines.append({"text": ln, "s": round(max(0.0, starts[first] - 0.05), 3)})
    end = (words[-1][2] if words else audio_end) + 0.3
    for i, ln in enumerate(out_lines):
        nxt = out_lines[i + 1]["s"] if i + 1 < len(out_lines) else end
        ln["d"] = round(nxt - ln["s"], 3)
    return out_lines, out_words


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("job_id")
    ap.add_argument("lines_json")
    ap.add_argument("out_dir")
    ap.add_argument("--voice", default="pratik")
    ap.add_argument("--style", default=None)
    ap.add_argument("--mode", default="whole", choices=["whole", "lines"])
    ap.add_argument("--timeout", type=int, default=900)
    a = ap.parse_args()
    lines = [ln.strip() for ln in json.load(open(a.lines_json)) if ln.strip()]
    os.makedirs(a.out_dir, exist_ok=True)
    job = {"type": "tts", "voice": a.voice, "lines": lines, "mode": a.mode, "words": True}
    if a.style:
        job["style"] = a.style
    print(f"pushing job {a.job_id} ({len(lines)} lines, voice {a.voice})", flush=True)
    wt, rerun = push_job(a.job_id, job)
    try:
        st = wait_result(wt, a.job_id, rerun, a.timeout)
        if not st.get("ok"):
            raise RuntimeError("bridge error: " + str(st.get("error")))
        res = os.path.join(wt, "results", a.job_id)
        src = os.path.join(res, st.get("file", "voice.wav"))
        dst = os.path.join(a.out_dir, "voice.wav")
        if src.endswith(".wav"):
            shutil.copy(src, dst)
        else:
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", "24000", dst], check=True)
        with wave.open(dst) as w:
            dur = w.getnframes() / w.getframerate()
        words_path = os.path.join(res, "words.json")
        timing = None
        if os.path.exists(words_path):
            try:
                lines_t, words_t = align_words(lines, json.load(open(words_path)), dur)
                timing = {"duration": round(dur, 3), "lines": lines_t, "words": words_t}
            except Exception as e:
                print("  word alignment failed, using voice_timing.py instead:", e)
        if timing is None:
            print("  no usable word timings from the bridge (" + str(st.get("words_error", "none")) +
                  "): running voice_timing.py", flush=True)
            subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "voice_timing.py"),
                            dst, a.lines_json, a.out_dir], check=True)
        else:
            json.dump(timing, open(os.path.join(a.out_dir, "timing.json"), "w"), indent=1)
            open(os.path.join(a.out_dir, "timing.js"), "w").write(
                "window.REAL_STARTS = " + json.dumps([w[1] for w in timing["words"]]) + ";\n")
            for ln in timing["lines"]:
                print(f"  {ln['s']:6.2f} +{ln['d']:5.2f}  {ln['text']}")
        print(f"voice ready: {dst} ({dur:.1f} s, {st.get('voice_kind')} voice, ~${st.get('est_cost_usd', 0)})")
    finally:
        shutil.rmtree(wt, ignore_errors=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("ERROR:", e, file=sys.stderr)
        sys.exit(1)

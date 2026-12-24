#!/usr/bin/env python3
"""Generate the game's music with the local ComfyUI (ACE-Step 1.5 turbo) and write web-ready MP3s.

  python3 -I tools/audio/gen.py                 # every track in tracks.json that has no MP3 yet
  python3 -I tools/audio/gen.py neon fever      # just these (regenerates them)
  python3 -I tools/audio/gen.py --seed 9 neon   # try another seed for a track
  python3 -I tools/audio/gen.py --master [neon …]   # make the MP3s again from the FLACs kept in raw/, no generation

Needs ComfyUI on 127.0.0.1:8188 (see the comfyui skill) and ffmpeg. One job at a time.
Output: audio/music/<name>.mp3 (loudness-normalised, short fades at both ends) and
audio/music/manifest.json (name -> seconds).
"""
import array, json, subprocess, sys, time, urllib.parse, urllib.request, uuid
from pathlib import Path

SERVER = "http://127.0.0.1:8188"
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / "audio" / "music"
RAW = ROOT / "tools" / "audio" / "raw"   # untouched FLACs from ComfyUI, kept so a track can be re-mastered


def graph(s, prefix):
    dur = float(s["duration"])
    return {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "ace_step_1.5_turbo_aio.safetensors"}},
        "2": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 3}},
        "3": {"class_type": "TextEncodeAceStepAudio1.5", "inputs": {
            "clip": ["1", 1], "tags": s["tags"], "lyrics": "[Instrumental]", "seed": s["seed"],
            "bpm": s["bpm"], "duration": dur, "timesignature": "4", "language": "en", "keyscale": s["keyscale"],
            "generate_audio_codes": True, "cfg_scale": 2.0, "temperature": 0.85, "top_p": 0.9, "top_k": 0, "min_p": 0.0}},
        "4": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["3", 0]}},
        "5": {"class_type": "EmptyAceStep1.5LatentAudio", "inputs": {"seconds": dur, "batch_size": 1}},
        "6": {"class_type": "KSampler", "inputs": {
            "model": ["2", 0], "positive": ["3", 0], "negative": ["4", 0], "latent_image": ["5", 0],
            "seed": s["seed"], "steps": 8, "cfg": 1, "sampler_name": "euler", "scheduler": "simple", "denoise": 1}},
        "7": {"class_type": "VAEDecodeAudio", "inputs": {"samples": ["6", 0], "vae": ["1", 2]}},
        "8": {"class_type": "SaveAudio", "inputs": {"audio": ["7", 0], "filename_prefix": prefix}},
    }


def api(path, body=None):
    req = urllib.request.Request(SERVER + path, json.dumps(body).encode() if body else None, {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=30))


def run(g):
    q = api("/queue")
    if q["queue_running"] or q["queue_pending"]:
        sys.exit("ComfyUI is busy with another job; not queueing.")
    pid = api("/prompt", {"prompt": g, "client_id": uuid.uuid4().hex})["prompt_id"]
    while True:
        h = api(f"/history/{pid}")
        if pid in h:
            st = h[pid].get("status", {})
            if st.get("status_str") == "error":
                sys.exit(f"job failed: {json.dumps(st)[:800]}")
            for out in h[pid]["outputs"].values():
                for a in out.get("audio", []):
                    # fetch through the API: the output folder depends on how the server was started
                    q = urllib.parse.urlencode({"filename": a["filename"], "subfolder": a.get("subfolder", ""), "type": a.get("type", "output")})
                    RAW.mkdir(parents=True, exist_ok=True)
                    dst = RAW / a["filename"]
                    dst.write_bytes(urllib.request.urlopen(f"{SERVER}/view?{q}", timeout=120).read())
                    return dst
            sys.exit("job finished with no audio output")
        time.sleep(2)


def music_end(src, below=34):
    """Seconds until the music is over: the last moment less than `below` dB quieter than its loud parts. The game loops the
    tracks, and the model likes to finish early and leave silence, which would be heard as a gap in every round."""
    rate, n = 8000, 400  # 50 ms windows
    pcm = array.array("h", subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"], capture_output=True, check=True).stdout)
    power = [sum(v * v for v in pcm[i:i + n]) for i in range(0, len(pcm) - n + 1, n)]
    limit = sorted(power)[int(len(power) * 0.9)] * 10 ** (-below / 10)
    return (max(i for i, p in enumerate(power) if p > limit) + 1) * n / rate


def master(src, dst, dur, skip=0):
    """skip: seconds of quiet lead-in to cut, for cues that must hit at once (fever, reach)."""
    fade, dur = 0.6, min(dur, music_end(src)) - skip
    af = f"loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.05,afade=t=out:st={dur - fade}:d={fade}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(skip), "-i", str(src), "-t", str(dur), "-af", af, "-ar", "44100",
                    "-c:a", "libmp3lame", "-b:a", "160k", str(dst)], check=True)
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dst)],
                       capture_output=True, text=True, check=True)
    return round(float(p.stdout), 2)


def main():
    args = sys.argv[1:]
    seed = None
    if args[:1] == ["--seed"]:
        seed, args = int(args[1]), args[2:]
    again = args[:1] == ["--master"]
    tracks = json.load(open(HERE / "tracks.json"))
    if again:
        args = args[1:] or list(tracks)
    OUT.mkdir(parents=True, exist_ok=True)
    mf = OUT / "manifest.json"
    manifest = json.load(open(mf)) if mf.exists() else {}
    names = args or [n for n in tracks if not (OUT / f"{n}.mp3").exists()]
    for n in names:
        s = dict(tracks[n])
        if seed is not None:
            s["seed"] = seed
        t0 = time.time()
        src = max(RAW.glob(f"{n}_[0-9]*.flac"), default=None) if again else run(graph(s, f"pachinko/{n}"))
        if not src:
            sys.exit(f"{n}: no FLAC in {RAW}")
        manifest[n] = master(src, OUT / f"{n}.mp3", s["duration"], s.get("skip", 0))
        json.dump(manifest, open(mf, "w"), indent=1)
        print(f"{n}: seed {s['seed']}, {manifest[n]} s, {time.time() - t0:.0f} s to make  <- {src}", flush=True)


if __name__ == "__main__":
    main()

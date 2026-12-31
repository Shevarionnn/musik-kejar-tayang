import base64
import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from google import genai

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent / "scripts"
VO_DIR = ROOT / "audio" / "vo"
KEY_FILE = ROOT / "portal" / ".gemini_api_key"

EPISODES = [
    ("ep02", "EP02_rain_pink_noise.md"),
    ("ep03", "EP03_pomodoro_25_vs_50.md"),
    ("ep04", "EP04_evening_light_rain.md"),
    ("ep05", "EP05_beat_afternoon_burnout.md"),
]

MODEL = "gemini-3.8-flash-lite-tts"
VOICE = "Charon"
SCENE_PAD = 0.65

SCENE_STYLES = [
    "warm, curious, engaging documentary opening, natural conversational rhythm",
    "thoughtful, crisp, analytical tone with light emphasis on key contrasts",
    "clear, dynamic science explainer, expressive intonation and steady clarity",
    "reassuring, grounded, practical coaching tone, calm confidence",
    "warm, serene, inviting closing cadence",
]


def load_api_key() -> str:
    if KEY_FILE.exists():
        k = KEY_FILE.read_text(encoding="utf-8").strip()
        if k:
            return k
    return os.environ["GEMINI_API_KEY"].strip()


def parse_scenes(md_path: Path) -> list[dict]:
    text = md_path.read_text(encoding="utf-8")
    parts = re.split(r"^###\s+\[SCENE[^\n]*\n?", text, flags=re.MULTILINE)
    scenes = []
    for part in parts[1:]:
        display_text = re.sub(r"\[(pause|beat)\]", "", part, flags=re.IGNORECASE)
        display_text = re.sub(r"\s+", " ", display_text).strip()

        tts_text = re.sub(r"\[pause\]", " <short pause> ", part, flags=re.IGNORECASE)
        tts_text = re.sub(r"\[beat\]", ", ", tts_text, flags=re.IGNORECASE)
        tts_text = re.sub(r"\s+", " ", tts_text).strip()
        if tts_text:
            scenes.append({"tts": tts_text, "display": display_text})
    return scenes


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def build_weighted_cues(display_text: str, duration: float, offset: float, max_chars: int = 56) -> list[dict]:
    # Split cleanly into natural subtitle chunks <= 56 chars, respecting sentence punctuation
    tokens = display_text.split()
    chunks = []
    cur = []
    for w in tokens:
        candidate = (" ".join(cur) + " " + w).strip() if cur else w
        ends_sent = bool(re.search(r"[.!?]$", w))
        ends_clause = bool(re.search(r"[,;:—]$", w))
        if cur and len(candidate) > max_chars:
            chunks.append(" ".join(cur))
            cur = [w]
        else:
            cur.append(w)
            if ends_sent or (ends_clause and len(" ".join(cur)) >= 34):
                chunks.append(" ".join(cur))
                cur = []
    if cur:
        chunks.append(" ".join(cur))

    weights = []
    for c in chunks:
        w = max(4.0, float(len(re.sub(r"\s+", "", c))))
        if re.search(r"[.!?]$", c):
            w += 4.5
        elif re.search(r"[,;:—]$", c):
            w += 2.0
        weights.append(w)

    total_w = sum(weights) or 1.0
    cues = []
    t = 0.0
    for c, w in zip(chunks, weights):
        seg = (w / total_w) * duration
        cues.append({
            "start": round(offset + t, 3),
            "end": round(offset + min(duration, t + seg - 0.04), 3),
            "text": c,
        })
        t += seg
    if cues:
        cues[-1]["end"] = round(offset + duration, 3)
    return cues


def synth_scene(client: genai.Client, tts_text: str, style: str, raw_wav: Path) -> None:
    interaction = client.interactions.create(
        model=MODEL,
        input=[{
            "type": "user_input",
            "content": [{
                "type": "text",
                "text": tts_text,
                "annotations": [{
                    "type": "speech_metadata",
                    "style": style,
                }],
            }],
        }],
        response_format={"type": "audio"},
        generation_config={
            "speech_config": [{"voice": VOICE}],
        },
    )
    audio_obj = interaction.output_audio
    if not audio_obj or not audio_obj.data:
        raise RuntimeError(f"No output_audio returned for scene text: {tts_text[:60]}")
    raw_wav.write_bytes(base64.b64decode(audio_obj.data))


def build_episode(client: genai.Client, ep_id: str, md_name: str):
    tmp_dir = ROOT / "rescue-explainers" / ep_id / "assets" / "audio" / "_tmp"
    shutil.rmtree(tmp_dir, ignore_errors=True)
    tmp_dir.mkdir(parents=True, exist_ok=True)
    VO_DIR.mkdir(parents=True, exist_ok=True)

    scenes = parse_scenes(SCRIPTS_DIR / md_name)
    assert len(scenes) == 5, f"{ep_id} expected 5 scenes, got {len(scenes)}"

    pad_wav = tmp_dir / "pad.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "lavfi", "-i", f"anullsrc=r=48000:cl=stereo:d={SCENE_PAD}",
            str(pad_wav),
        ],
        check=True,
    )

    scene_timings = []
    all_captions = []
    concat_files = []
    cursor = 0.0

    for idx, sc in enumerate(scenes):
        raw_wav = tmp_dir / f"s{idx + 1}_raw.wav"
        wav_path = tmp_dir / f"s{idx + 1}.wav"
        style = SCENE_STYLES[min(idx, len(SCENE_STYLES) - 1)]
        print(f"[{ep_id}] Generating scene {idx + 1}/5 via {MODEL} ({VOICE})...", flush=True)
        synth_scene(client, sc["tts"], style, raw_wav)
        # Trim tiny trailing silence & normalize to 48kHz stereo
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(raw_wav), "-ar", "48000", "-ac", "2", str(wav_path)],
            check=True,
        )
        speech_dur = probe_duration(wav_path)
        all_captions.extend(build_weighted_cues(sc["display"], speech_dur, cursor))

        total_scene_dur = speech_dur + (SCENE_PAD if idx < len(scenes) - 1 else 0.0)
        scene_timings.append({
            "index": idx + 1,
            "start": round(cursor, 3),
            "speechDuration": round(speech_dur, 3),
            "duration": round(total_scene_dur, 3),
        })
        concat_files.append(wav_path)
        if idx < len(scenes) - 1:
            concat_files.append(pad_wav)
        cursor += total_scene_dur

    concat_list = tmp_dir / "concat.txt"
    concat_list.write_text("\n".join(f"file '{p.as_posix()}'" for p in concat_files), encoding="utf-8")
    vo_out = VO_DIR / f"{ep_id}.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "concat", "-safe", "0", "-i", str(concat_list),
            "-ar", "48000", "-ac", "2", str(vo_out),
        ],
        check=True,
    )
    vo_dur = probe_duration(vo_out)
    total_duration = round(vo_dur + 1.5, 2)
    scene_timings[-1]["duration"] = round(total_duration - scene_timings[-1]["start"], 3)

    timings = {
        "episode": ep_id,
        "model": MODEL,
        "voice": VOICE,
        "voDuration": round(vo_dur, 3),
        "totalDuration": total_duration,
        "scenes": scene_timings,
        "captions": all_captions,
    }
    timings_path = ROOT / "rescue-explainers" / ep_id / "assets" / "audio" / "timings.json"
    timings_path.write_text(json.dumps(timings, indent=2), encoding="utf-8")
    shutil.rmtree(tmp_dir, ignore_errors=True)
    print(f"[{ep_id}] DONE vo={vo_dur:.2f}s total={total_duration:.2f}s cues={len(all_captions)}", flush=True)


def main():
    api_key = load_api_key()
    client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta"})
    for ep_id, md_name in EPISODES:
        build_episode(client, ep_id, md_name)


if __name__ == "__main__":
    main()

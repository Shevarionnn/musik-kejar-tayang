import base64
import os
import subprocess
from pathlib import Path
from google import genai

ROOT = Path(__file__).resolve().parent
KEY_FILE = ROOT / "portal" / ".gemini_api_key"
MODEL = "gemini-nano-banana-2.1"

T2I_JOBS = [
    (
        ROOT / "exports" / "CH-I" / "branding" / "profile.png",
        "1:1",
        "Minimalist luxury YouTube music channel avatar icon, glowing warm amber vinyl record and golden crescent moon over deep twilight indigo backdrop, vector emblem style, clean centered composition, no text, no watermark",
    ),
    (
        ROOT / "exports" / "CH-J" / "branding" / "profile.png",
        "1:1",
        "Minimalist YouTube music channel avatar icon, warm golden acoustic guitar strings and vintage brass microphone silhouette on deep emerald-black backdrop, modern emblem style, clean centered composition, no text, no watermark",
    ),
]

I2I_JOBS = [
    (
        ROOT / "exports" / "CH-I" / "thumbs" / "orig_v1.jpg",
        ROOT / "exports" / "CH-I" / "thumbs" / "remade_v1.jpg",
        "Keep the exact large bold yellow headline BETHARIA SONATA, the full 12-song numbered white tracklist 01 to 12 on the left verbatim, and Lagu Kenangan 80an-90an bottom right, but replace the black background with a bright warm sunlit vintage wooden veranda overlooking misty tea hills at golden hour, realistic DSLR 85mm f/1.8 portrait photography of the smiling Indonesian woman singer on the right with natural skin texture and warm rim lighting, clean dark subtle gradient behind left text so every song title pops clearly, no watermark",
    ),
    (
        ROOT / "exports" / "CH-I" / "thumbs" / "orig_v2.jpg",
        ROOT / "exports" / "CH-I" / "thumbs" / "remade_v2.jpg",
        "Keep the exact large bold yellow headline BETHARIA SONATA, the full 12-song numbered white tracklist 01 to 12 on the left verbatim, and Lagu Kenangan 80an-90an bottom right, but replace the black background with a bright cozy sunlit retro living room window with warm morning sunlight and soft indoor plants, realistic DSLR 85mm f/1.8 portrait of the Indonesian woman singer on the right with natural skin detail and crisp readability, dark subtle gradient behind left text so every song title pops clearly, no watermark",
    ),
    (
        ROOT / "exports" / "CH-I" / "thumbs" / "orig_v3.jpg",
        ROOT / "exports" / "CH-I" / "thumbs" / "remade_v3.jpg",
        "Keep the exact large bold yellow headline BETHARIA SONATA, the full 12-song numbered white tracklist 01 to 12 on the left verbatim, and Lagu Kenangan 80an-90an bottom right, but replace the black background with a bright breezy lakeside gazebo at sunset with warm amber sky and soft bokeh, realistic DSLR 85mm f/1.8 portrait of the smiling Indonesian woman singer on the right with natural skin texture, clean dark subtle gradient behind left tracklist for high contrast, no watermark",
    ),
    (
        ROOT / "exports" / "CH-J" / "thumbs" / "orig_v1.jpg",
        ROOT / "exports" / "CH-J" / "thumbs" / "remade_v1.jpg",
        "Remake cleanly in bright vibrant style: keep top left bold headline KERAMAT RHOMA IRAMA Lagu Terbaik and the large 2-column numbered song list 01 to 20 clearly readable on the left (fix spelling 13. Pantun Cinta), remove TANPA IKLAN badge and remove duplicate bottom banner, keep sunny bright green Indonesian rice terraces background, realistic DSLR 85mm f/1.8 portrait of the Indonesian male dangdut singer on the right with natural skin texture and warm sunlight, clean alignment with zero right-edge gap, no watermark",
    ),
    (
        ROOT / "exports" / "CH-J" / "thumbs" / "orig_v2.jpg",
        ROOT / "exports" / "CH-J" / "thumbs" / "remade_v2.jpg",
        "Remake cleanly in bright varied scenery: keep top left bold headline RHOMA IRAMA KOLEKSI TERBAIK and the large 2-column numbered song list 01 to 20 clearly readable on the left (13. Pantun Cinta), remove TANPA IKLAN badge and duplicate bottom banner, replace background with a bright golden sunset tropical coastal bay and palm silhouettes, realistic DSLR 85mm f/1.8 portrait of the Indonesian male singer on the right with natural skin texture, crisp high-contrast dark scrim behind tracklist, no watermark",
    ),
    (
        ROOT / "exports" / "CH-J" / "thumbs" / "orig_v3.jpg",
        ROOT / "exports" / "CH-J" / "thumbs" / "remade_v3.jpg",
        "Remake cleanly in bright warm acoustic style: keep top left bold headline NOSTALGIA RHOMA IRAMA HITS ABADI and the large 2-column numbered song list 01 to 20 clearly readable on the left (13. Pantun Cinta), remove TANPA IKLAN badge and duplicate bottom banner, replace background with a bright warm sunlit classic teakwood veranda with acoustic guitar softly blurred behind, realistic DSLR 85mm f/1.8 portrait of the Indonesian male singer on the right with natural skin texture, clean alignment, no watermark",
    ),
]


def save_output(data_b64: str, out_path: Path):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    raw = base64.b64decode(data_b64)
    if out_path.suffix.lower() in (".jpg", ".jpeg"):
        tmp = out_path.with_suffix(".raw.bin")
        tmp.write_bytes(raw)
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-q:v", "2", str(out_path)],
            check=True,
        )
        tmp.unlink(missing_ok=True)
    else:
        out_path.write_bytes(raw)


def main():
    api_key = KEY_FILE.read_text(encoding="utf-8").strip() if KEY_FILE.exists() else os.environ["GEMINI_API_KEY"].strip()
    client = genai.Client(api_key=api_key)

    for out_path, ar, prompt in T2I_JOBS:
        print(f"T2I -> {out_path.relative_to(ROOT)}", flush=True)
        res = client.interactions.create(
            model=MODEL,
            input=prompt,
            response_format={"type": "image", "aspect_ratio": ar, "image_size": "1K"},
        )
        save_output(res.output_image.data, out_path)

    for ref_path, out_path, prompt in I2I_JOBS:
        print(f"I2I -> {out_path.relative_to(ROOT)}", flush=True)
        img_b64 = base64.b64encode(ref_path.read_bytes()).decode("utf-8")
        res = client.interactions.create(
            model=MODEL,
            input=[
                {"type": "text", "text": prompt},
                {"type": "image", "data": img_b64, "mime_type": "image/jpeg"},
            ],
            response_format={"type": "image", "aspect_ratio": "16:9", "image_size": "1K"},
        )
        save_output(res.output_image.data, out_path)

    print("NANO_BANANA_ASSETS_DONE", flush=True)


if __name__ == "__main__":
    main()

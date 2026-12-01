#!/usr/bin/env python3
"""
Deterministic dataset validator and train/val/test splitter for Phase 8 Vegetable Classifier.
Checks supported formats, image integrity, minimum size, SHA-256 exact duplicates,
aHash near-duplicates, class balance, and writes split manifests outside public/.
"""

import argparse
import hashlib
import json
import random
from collections import defaultdict
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError as exc:
    raise SystemExit("Pillow is required: pip install pillow") from exc

ALLOWED_CLASSES = [
    "tomato",
    "onion",
    "potato",
    "green-chilli",
    "cabbage",
    "carrot",
    "garlic",
    "other",
]
SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MIN_DIMENSION = 64


def compute_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def compute_ahash(img: Image.Image, size: int = 8) -> str:
    gray = ImageOps.exif_transpose(img).convert("L").resize((size, size))
    pixels = list(gray.get_flattened_data() if hasattr(gray, "get_flattened_data") else gray.getdata())
    avg = sum(pixels) / len(pixels)
    bits = "".join("1" if p >= avg else "0" for p in pixels)
    return f"{int(bits, 2):016x}"


def extract_group_key(path: Path) -> str:
    # Files named e.g. session01_001.jpg or objA__2.jpg stay in the same split
    stem = path.stem
    if "__" in stem:
        return stem.split("__", 1)[0]
    parts = stem.split("_")
    if len(parts) >= 2 and parts[0].lower().startswith(("session", "batch", "grp", "obj")):
        return parts[0]
    return stem


def validate_and_split(dataset_dir: Path, output_dir: Path, seed: int = 42):
    output_dir.mkdir(parents=True, exist_ok=True)
    seen_sha = {}
    seen_ahash = defaultdict(list)
    corrupted = []
    too_small = []
    unsupported = []
    valid_by_class = {cls: [] for cls in ALLOWED_CLASSES}

    for cls in ALLOWED_CLASSES:
        cls_dir = dataset_dir / cls
        if not cls_dir.is_dir():
            continue
        for file_path in sorted(cls_dir.rglob("*")):
            if not file_path.is_file():
                continue
            ext = file_path.suffix.lower()
            if ext not in SUPPORTED_EXTS:
                unsupported.append(str(file_path))
                continue

            sha = compute_sha256(file_path)
            if sha in seen_sha:
                continue
            seen_sha[sha] = str(file_path)

            try:
                with Image.open(file_path) as img:
                    img.verify()
                with Image.open(file_path) as img:
                    width, height = img.size
                    if width < MIN_DIMENSION or height < MIN_DIMENSION:
                        too_small.append({"path": str(file_path), "size": [width, height]})
                        continue
                    ahash = compute_ahash(img)
            except Exception as err:
                corrupted.append({"path": str(file_path), "error": str(err)})
                continue

            seen_ahash[ahash].append((cls, str(file_path)))
            valid_by_class[cls].append({
                "path": str(file_path.relative_to(dataset_dir)).replace("\\", "/"),
                "label": cls,
                "width": width,
                "height": height,
                "sha256": sha,
                "ahash": ahash,
                "group": extract_group_key(file_path),
            })

    rng = random.Random(seed)
    splits = {"train": [], "validation": [], "test": []}
    class_summary = {}

    for cls, items in valid_by_class.items():
        groups = defaultdict(list)
        for item in items:
            groups[item["group"]].append(item)
        group_keys = sorted(groups.keys())
        rng.shuffle(group_keys)

        total = len(items)
        train_target = round(total * 0.70)
        val_target = round(total * 0.15)

        counts = {"train": 0, "validation": 0, "test": 0}
        for gkey in group_keys:
            bucket = "test"
            if counts["train"] < train_target:
                bucket = "train"
            elif counts["validation"] < val_target:
                bucket = "validation"
            for rec in groups[gkey]:
                splits[bucket].append(rec)
                counts[bucket] += 1

        class_summary[cls] = {
            "total": total,
            **counts,
            "meetsMinimum100": total >= 100,
        }

    near_duplicates = [
        {"ahash": h, "files": files}
        for h, files in seen_ahash.items()
        if len(files) > 1
    ]

    report = {
        "seed": seed,
        "totalValidImages": sum(v["total"] for v in class_summary.values()),
        "classSummary": class_summary,
        "unsupportedCount": len(unsupported),
        "corruptedCount": len(corrupted),
        "tooSmallCount": len(too_small),
        "nearDuplicateClusters": len(near_duplicates),
        "corruptedSample": corrupted[:20],
        "tooSmallSample": too_small[:20],
        "nearDuplicatesSample": near_duplicates[:20],
    }

    (output_dir / "dataset-report.json").write_text(
        json.dumps(report, indent=2) + "\n", encoding="utf-8"
    )
    (output_dir / "dataset-splits.json").write_text(
        json.dumps(splits, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(report, indent=2))


def main():
    parser = argparse.ArgumentParser(description="Validate and split Phase 8 vegetable dataset.")
    parser.add_argument("--dataset-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    validate_and_split(args.dataset_dir, args.output_dir, args.seed)


if __name__ == "__main__":
    main()

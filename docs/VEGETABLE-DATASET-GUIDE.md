# Vegetable Dataset Preparation Guide

Reference documentation for assembling the 8-class dataset described in `training/vegetable-classifier/README.md` and validated by `training/vegetable-classifier/prepare-dataset.py`.

## Directory Layout (Outside `public/`, Ignored by Git)

Place raw class images under:
`training/vegetable-classifier/dataset/raw/<class_name>/`

Required class folders:
`tomato`, `onion`, `garlic`, `potato`, `carrot`, `green-chilli`, `cabbage`, `other`

## Quality & Sourcing Notes

- **Minimum Image Size:** `>= 64x64` px; JPEG, PNG, or WebP only (checked and EXIF-transposed via `prepare-dataset.py`).
- **Capsicum vs Green Chilli Guard:** Exclude bell pepper / capsicum images from `green-chilli` so the classifier distinguishes slim elongated green chillies accurately.
- **Background Diversity (`other`):** Include empty hands, crates, bags, floors, and non-catalog crops under `other` to suppress false positives.
- **Deduplication & Splitting:** `prepare-dataset.py` removes exact SHA-256 duplicates, flags perceptual near-duplicates via aHash, groups augmented variants safely, and writes deterministic 70% train / 15% val / 15% test splits (`seed = 42`) under `training/vegetable-classifier/dataset/prepared/`.
